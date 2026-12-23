import type {
  MarkdownEditorAdapter,
  ToolbarActionDef,
} from "../types"
import type { TextEditResult } from "./types"

export function computeInsertText(
  doc: string,
  from: number,
  to: number,
  text: string
): TextEditResult {
  const value = doc.slice(0, from) + text + doc.slice(to)
  const cursor = from + text.length
  return { value, selectionStart: cursor, selectionEnd: cursor }
}

export function computeWrapSelection(
  doc: string,
  from: number,
  to: number,
  before: string,
  after: string,
  defaultText = "text"
): TextEditResult {
  const selected = doc.slice(from, to)
  const hasWhitespaceAffix = before.trim() === "" || after.trim() === ""

  // Unwrap if markers already surround the selection
  if (
    !hasWhitespaceAffix &&
    selected &&
    from >= before.length &&
    doc.slice(from - before.length, from) === before &&
    doc.slice(to, to + after.length) === after
  ) {
    const value =
      doc.slice(0, from - before.length) +
      selected +
      doc.slice(to + after.length)
    return {
      value,
      selectionStart: from - before.length,
      selectionEnd: to - before.length,
    }
  }

  // Unwrap if markers are inside the selection
  if (
    !hasWhitespaceAffix &&
    selected.length >= before.length + after.length &&
    selected.startsWith(before) &&
    selected.endsWith(after)
  ) {
    const inner = selected.slice(before.length, selected.length - after.length)
    const value = doc.slice(0, from) + inner + doc.slice(to)
    return {
      value,
      selectionStart: from,
      selectionEnd: from + inner.length,
    }
  }

  const textToWrap = selected || defaultText
  const next = `${before}${textToWrap}${after}`
  const value = doc.slice(0, from) + next + doc.slice(to)
  return {
    value,
    selectionStart: from + before.length,
    selectionEnd: from + before.length + textToWrap.length,
  }
}

export function computeReplaceCurrentLine(
  doc: string,
  cursor: number,
  updater: (lineText: string) => string
): TextEditResult {
  const lineStart = doc.lastIndexOf("\n", Math.max(0, cursor - 1)) + 1
  const nextNewline = doc.indexOf("\n", cursor)
  const lineEnd = nextNewline === -1 ? doc.length : nextNewline
  const currentLine = doc.slice(lineStart, lineEnd)
  const updated = updater(currentLine)
  const value = doc.slice(0, lineStart) + updated + doc.slice(lineEnd)
  const nextCursor = lineStart + updated.length
  return { value, selectionStart: nextCursor, selectionEnd: nextCursor }
}

export function computeListEnter(
  doc: string,
  from: number,
  to: number
): TextEditResult | null {
  if (from !== to) return null

  const lineStart = doc.lastIndexOf("\n", Math.max(0, from - 1)) + 1
  const nextNewline = doc.indexOf("\n", from)
  const lineEnd = nextNewline === -1 ? doc.length : nextNewline
  const lineContent = doc.slice(lineStart, lineEnd)
  const textBeforeCursor = doc.slice(lineStart, from)

  const emptyListMatch = /^(\s*)([-*+](\s+\[[ xX]\])?|\d+[.)])\s*$/.exec(
    lineContent
  )
  if (emptyListMatch) {
    const indent = emptyListMatch[1]
    const replacement = indent.length >= 2 ? indent.slice(2) : ""
    const value = doc.slice(0, lineStart) + replacement + doc.slice(lineEnd)
    const nextPos = lineStart + replacement.length
    return { value, selectionStart: nextPos, selectionEnd: nextPos }
  }

  if (/^(\s*>)+\s*$/.test(lineContent)) {
    const value = doc.slice(0, lineStart) + doc.slice(lineEnd)
    return { value, selectionStart: lineStart, selectionEnd: lineStart }
  }

  const taskMatch = /^(\s*)([-*+])\s+\[[ xX]\]\s+(.*)$/.exec(textBeforeCursor)
  if (taskMatch) {
    return computeInsertText(
      doc,
      from,
      to,
      `\n${taskMatch[1]}${taskMatch[2]} [ ] `
    )
  }

  const unorderedMatch = /^(\s*)([-*+])\s+(.*)$/.exec(textBeforeCursor)
  if (unorderedMatch) {
    return computeInsertText(
      doc,
      from,
      to,
      `\n${unorderedMatch[1]}${unorderedMatch[2]} `
    )
  }

  const orderedMatch = /^(\s*)(\d+)([.)])\s+(.*)$/.exec(textBeforeCursor)
  if (orderedMatch) {
    const nextNum = parseInt(orderedMatch[2], 10) + 1
    return computeInsertText(
      doc,
      from,
      to,
      `\n${orderedMatch[1]}${nextNum}${orderedMatch[3]} `
    )
  }

  const quoteMatch = /^(\s*>+\s*)(.*)$/.exec(textBeforeCursor)
  if (quoteMatch) {
    return computeInsertText(doc, from, to, `\n${quoteMatch[1]}`)
  }

  return null
}

export function computeListTab(
  doc: string,
  cursor: number,
  outdent: boolean
): TextEditResult | null {
  const lineStart = doc.lastIndexOf("\n", Math.max(0, cursor - 1)) + 1
  const nextNewline = doc.indexOf("\n", cursor)
  const lineEnd = nextNewline === -1 ? doc.length : nextNewline
  const lineContent = doc.slice(lineStart, lineEnd)

  const listMatch = /^(\s*)([-*+](\s+\[[ xX]\])?|\d+[.)])\s+/.exec(lineContent)
  if (!listMatch) return null

  const currentIndent = listMatch[1]
  if (outdent) {
    if (currentIndent.length < 2) return null
    const removeCount = currentIndent.startsWith("  ") ? 2 : 1
    const value =
      doc.slice(0, lineStart) + doc.slice(lineStart + removeCount)
    const nextPos = Math.max(lineStart, cursor - removeCount)
    return { value, selectionStart: nextPos, selectionEnd: nextPos }
  }

  const value = doc.slice(0, lineStart) + "  " + doc.slice(lineStart)
  const nextPos = cursor + 2
  return { value, selectionStart: nextPos, selectionEnd: nextPos }
}

export function executeToolbarAction(
  adapter: MarkdownEditorAdapter,
  action: ToolbarActionDef
) {
  if (action.id === "undo") {
    adapter.undo?.()
    return
  }
  if (action.id === "redo") {
    adapter.redo?.()
    return
  }
  if (action.type === "heading" && action.level) {
    const hashes = "#".repeat(action.level) + " "
    adapter.replaceCurrentLine((line) => {
      if (line.startsWith(hashes)) return line.slice(hashes.length)
      const cleanLine = line.replace(/^#{1,6}\s*/, "")
      return `${hashes}${cleanLine || action.fallback || ""}`
    })
    return
  }
  if (action.id === "hr") {
    adapter.insertText("\n---\n")
    return
  }
  if (action.id === "table") {
    adapter.insertText(action.prefix || "")
    return
  }
  if (action.prefix || action.suffix) {
    adapter.wrapSelection(
      action.prefix || "",
      action.suffix || "",
      action.fallback
    )
  }
}
