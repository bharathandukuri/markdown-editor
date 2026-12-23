import { describe, expect, it, vi } from "vitest"
import {
  TOOLBAR_ACTIONS,
  computeInsertText,
  computeListEnter,
  computeListTab,
  computeReplaceCurrentLine,
  computeWrapSelection,
  createCodeMirrorMarkdownAdapter,
  executeToolbarAction,
  formatShortcut,
} from "@/components/markdown-toolbar"

describe("markdown-ops", () => {
  it("inserts text at selection range", () => {
    expect(computeInsertText("hello world", 6, 11, "there")).toEqual({
      value: "hello there",
      selectionStart: 11,
      selectionEnd: 11,
    })
  })

  it("wraps selection, uses fallback when empty, and unwraps surrounding or inner markers", () => {
    expect(computeWrapSelection("hello world", 6, 11, "**", "**")).toEqual({
      value: "hello **world**",
      selectionStart: 8,
      selectionEnd: 13,
    })

    expect(computeWrapSelection("hello ", 6, 6, "**", "**", "bold")).toEqual({
      value: "hello **bold**",
      selectionStart: 8,
      selectionEnd: 12,
    })

    // Unwrap markers outside selection
    expect(computeWrapSelection("hello **world**", 8, 13, "**", "**")).toEqual({
      value: "hello world",
      selectionStart: 6,
      selectionEnd: 11,
    })

    // Unwrap markers inside selection
    expect(computeWrapSelection("hello **world**", 6, 15, "**", "**")).toEqual({
      value: "hello world",
      selectionStart: 6,
      selectionEnd: 11,
    })
  })

  it("replaces the current line cleanly", () => {
    const res = computeReplaceCurrentLine("first\nsecond\nthird", 8, (line) =>
      `## ${line}`
    )
    expect(res.value).toBe("first\n## second\nthird")
    expect(res.selectionStart).toBe(15)
  })

  it("continues unordered, ordered, task lists, blockquotes, and exits empty items", () => {
    expect(computeListEnter("- item one", 10, 10)?.value).toBe(
      "- item one\n- "
    )
    expect(computeListEnter("  2. second", 11, 11)?.value).toBe(
      "  2. second\n  3. "
    )
    expect(computeListEnter("- [x] done", 10, 10)?.value).toBe(
      "- [x] done\n- [ ] "
    )
    expect(computeListEnter("> quote", 7, 7)?.value).toBe("> quote\n> ")
    expect(computeListEnter("  - ", 4, 4)?.value).toBe("")
    expect(computeListEnter("> ", 2, 2)?.value).toBe("")
    expect(computeListEnter("plain line", 10, 10)).toBeNull()
  })

  it("indents and outdents list items on Tab / Shift+Tab", () => {
    expect(computeListTab("- item", 4, false)).toEqual({
      value: "  - item",
      selectionStart: 6,
      selectionEnd: 6,
    })
    expect(computeListTab("  - item", 6, true)).toEqual({
      value: "- item",
      selectionStart: 4,
      selectionEnd: 4,
    })
    expect(computeListTab("- item", 2, true)).toBeNull()
    expect(computeListTab("plain text", 3, false)).toBeNull()
  })

  it("executes toolbar heading toggle, hr, table, inline, and history actions", () => {
    let doc = "Title"
    const adapter = {
      getValue: () => doc,
      getSelectedText: () => "",
      insertText: vi.fn((t: string) => {
        doc += t
      }),
      wrapSelection: vi.fn(),
      replaceCurrentLine: vi.fn((updater: (l: string) => string) => {
        doc = updater(doc)
      }),
      undo: vi.fn(),
      redo: vi.fn(),
    }

    const h2 = TOOLBAR_ACTIONS.find((a) => a.id === "h2")!
    executeToolbarAction(adapter, h2)
    expect(doc).toBe("## Title")
    executeToolbarAction(adapter, h2)
    expect(doc).toBe("Title")

    const hr = TOOLBAR_ACTIONS.find((a) => a.id === "hr")!
    executeToolbarAction(adapter, hr)
    expect(adapter.insertText).toHaveBeenCalledWith("\n---\n")

    const bold = TOOLBAR_ACTIONS.find((a) => a.id === "bold")!
    executeToolbarAction(adapter, bold)
    expect(adapter.wrapSelection).toHaveBeenCalledWith("**", "**", "bold text")

    executeToolbarAction(
      adapter,
      TOOLBAR_ACTIONS.find((a) => a.id === "undo")!
    )
    executeToolbarAction(
      adapter,
      TOOLBAR_ACTIONS.find((a) => a.id === "redo")!
    )
    expect(adapter.undo).toHaveBeenCalledTimes(1)
    expect(adapter.redo).toHaveBeenCalledTimes(1)
  })
})

describe("toolbar-config and codemirror-adapter", () => {
  it("has unique action IDs and formats shortcuts", () => {
    const ids = TOOLBAR_ACTIONS.map((a) => a.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(formatShortcut("Mod+Alt+I")).toMatch(/Ctrl\+Alt\+I|⌘⌥I/)
  })

  it("wraps CodeMirror-like EditorView instances", () => {
    let text = "hello world"
    let sel = { from: 6, to: 11, head: 11 }
    const undo = vi.fn()
    const redo = vi.fn()
    const focus = vi.fn()

    const mockView = {
      state: {
        doc: {
          toString: () => text,
          sliceString: (from: number, to?: number) => text.slice(from, to),
          lineAt: (pos: number) => {
            void pos
            return { from: 0, to: text.length, text }
          },
        },
        selection: {
          get main() {
            return sel
          },
        },
      },
      dispatch(tr: {
        changes?: { from: number; to: number; insert: string }
        selection?: { anchor: number; head?: number }
      }) {
        if (tr.changes) {
          text =
            text.slice(0, tr.changes.from) +
            tr.changes.insert +
            text.slice(tr.changes.to)
        }
        if (tr.selection) {
          sel = {
            from: tr.selection.anchor,
            to: tr.selection.head ?? tr.selection.anchor,
            head: tr.selection.head ?? tr.selection.anchor,
          }
        }
      },
      focus,
    }

    const adapter = createCodeMirrorMarkdownAdapter(mockView, { undo, redo })
    expect(adapter.getSelectedText()).toBe("world")
    adapter.wrapSelection("**", "**")
    expect(text).toBe("hello **world**")
    adapter.undo?.()
    adapter.redo?.()
    expect(undo).toHaveBeenCalledWith(mockView)
    expect(redo).toHaveBeenCalledWith(mockView)
    expect(focus).toHaveBeenCalled()
  })
})
