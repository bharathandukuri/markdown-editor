import type { EditorView } from "@codemirror/view"

/**
 * Handles Enter key press for intelligent Markdown list and blockquote continuation:
 * 1. Unordered lists: `- `, `* `, `+ ` -> continues with the same bullet and indent
 * 2. Ordered lists: `1. `, `2. ` -> continues with incremented number and same indent
 * 3. Task lists: `- [ ] `, `- [x] ` -> continues with `- [ ] ` (unchecked)
 * 4. Blockquotes: `> ` -> continues with `> `
 * 5. Empty list item / blockquote: pressing Enter clears the marker to cleanly exit the list
 */
export function handleMarkdownListEnter(view: EditorView): boolean {
  const sel = view.state.selection.main
  if (!sel.empty) return false

  const line = view.state.doc.lineAt(sel.head)
  const lineContent = line.text
  const textBeforeCursor = lineContent.slice(0, sel.head - line.from)

  // 1. Empty list item (e.g. "- ", "* ", "+ ", "1. ", "1) ", "- [ ] ", "- [x] ")
  const emptyListMatch = /^(\s*)([-*+](\s+\[[ xX]\])?|\d+[.)])\s*$/.exec(lineContent)
  if (emptyListMatch) {
    const indent = emptyListMatch[1]
    const replacement = indent.length >= 2 ? indent.slice(2) : ""
    view.dispatch({
      changes: { from: line.from, to: line.to, insert: replacement },
      selection: { anchor: line.from + replacement.length },
      scrollIntoView: true,
    })
    return true
  }

  // 2. Empty blockquote (e.g. "> ", "> > ")
  if (/^(\s*>)+\s*$/.test(lineContent)) {
    view.dispatch({
      changes: { from: line.from, to: line.to, insert: "" },
      selection: { anchor: line.from },
      scrollIntoView: true,
    })
    return true
  }

  // 3. Task list item
  const taskListMatch = /^(\s*)([-*+])\s+\[[ xX]\]\s+(.*)$/.exec(textBeforeCursor)
  if (taskListMatch) {
    insertContinuation(view, sel.head, `${taskListMatch[1]}${taskListMatch[2]} [ ] `)
    return true
  }

  // 4. Unordered bullet list
  const unorderedMatch = /^(\s*)([-*+])\s+(.*)$/.exec(textBeforeCursor)
  if (unorderedMatch) {
    insertContinuation(view, sel.head, `${unorderedMatch[1]}${unorderedMatch[2]} `)
    return true
  }

  // 5. Ordered numbered list
  const orderedMatch = /^(\s*)(\d+)([.)])\s+(.*)$/.exec(textBeforeCursor)
  if (orderedMatch) {
    const nextNum = parseInt(orderedMatch[2], 10) + 1
    insertContinuation(view, sel.head, `${orderedMatch[1]}${nextNum}${orderedMatch[3]} `)
    return true
  }

  // 6. Blockquote
  const blockquoteMatch = /^(\s*>+\s*)(.*)$/.exec(textBeforeCursor)
  if (blockquoteMatch) {
    insertContinuation(view, sel.head, blockquoteMatch[1])
    return true
  }

  return false
}

/**
 * Handles Tab and Shift+Tab key press on list items to indent/outdent
 */
export function handleMarkdownListTab(view: EditorView, outdent: boolean): boolean {
  const sel = view.state.selection.main
  const line = view.state.doc.lineAt(sel.head)
  const listMatch = /^(\s*)([-*+](\s+\[[ xX]\])?|\d+[.)])\s+/.exec(line.text)
  if (!listMatch) return false

  const currentIndent = listMatch[1]

  if (outdent) {
    if (currentIndent.length < 2) return false
    const spacesToRemove = currentIndent.startsWith("  ") ? 2 : 1
    const nextPos = Math.max(line.from, sel.head - spacesToRemove)
    view.dispatch({
      changes: { from: line.from, to: line.from + spacesToRemove, insert: "" },
      selection: { anchor: nextPos },
      scrollIntoView: true,
    })
    return true
  }

  view.dispatch({
    changes: { from: line.from, to: line.from, insert: "  " },
    selection: { anchor: sel.head + 2 },
    scrollIntoView: true,
  })
  return true
}

function insertContinuation(view: EditorView, pos: number, nextMarker: string) {
  const text = `\n${nextMarker}`
  view.dispatch({
    changes: { from: pos, to: pos, insert: text },
    selection: { anchor: pos + text.length },
    scrollIntoView: true,
  })
}
