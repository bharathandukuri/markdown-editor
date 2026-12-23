import * as React from "react"
import type { MarkdownEditorAdapter } from "../types"
import {
  computeInsertText,
  computeReplaceCurrentLine,
  computeWrapSelection,
  executeToolbarAction,
} from "./markdown-ops"
import { TOOLBAR_ACTIONS } from "../toolbar-config"

export interface CodeMirrorLineLike {
  from: number
  to: number
  text: string
}

export interface CodeMirrorViewLike {
  state: {
    doc: {
      toString(): string
      sliceString(from: number, to?: number): string
      lineAt(pos: number): CodeMirrorLineLike
    }
    selection: {
      main: {
        from: number
        to: number
        head: number
      }
    }
  }
  dispatch(tr: {
    changes?: { from: number; to: number; insert: string }
    selection?: { anchor: number; head?: number }
    scrollIntoView?: boolean
  }): void
  focus(): void
}

export interface CreateCodeMirrorMarkdownAdapterOptions {
  /** Wire `@codemirror/commands` `undo` here if undo button is enabled */
  undo?: (view: CodeMirrorViewLike) => boolean | void
  /** Wire `@codemirror/commands` `redo` here if redo button is enabled */
  redo?: (view: CodeMirrorViewLike) => boolean | void
  canUndo?: boolean
  canRedo?: boolean
}

export interface CodeMirrorKeyBindingLike {
  key: string
  run: (view: CodeMirrorViewLike) => boolean
}

/**
 * Adapter factory connecting a CodeMirror 6 `EditorView` to `MarkdownToolbar`
 * with zero forced `@codemirror/*` dependency in the bundle.
 */
export function createCodeMirrorMarkdownAdapter(
  view: CodeMirrorViewLike | null | undefined,
  options: CreateCodeMirrorMarkdownAdapterOptions = {}
): MarkdownEditorAdapter {
  const getView = () => view ?? null

  return {
    getValue: () => getView()?.state.doc.toString() ?? "",
    getSelectedText: () => {
      const v = getView()
      if (!v) return ""
      const { from, to } = v.state.selection.main
      return v.state.doc.sliceString(from, to)
    },
    insertText: (text: string) => {
      const v = getView()
      if (!v) return
      const doc = v.state.doc.toString()
      const { from, to } = v.state.selection.main
      const edit = computeInsertText(doc, from, to, text)
      v.dispatch({
        changes: { from: 0, to: doc.length, insert: edit.value },
        selection: { anchor: edit.selectionStart, head: edit.selectionEnd },
        scrollIntoView: true,
      })
      v.focus()
    },
    wrapSelection: (before: string, after: string, defaultText?: string) => {
      const v = getView()
      if (!v) return
      const doc = v.state.doc.toString()
      const { from, to } = v.state.selection.main
      const edit = computeWrapSelection(doc, from, to, before, after, defaultText)
      v.dispatch({
        changes: { from: 0, to: doc.length, insert: edit.value },
        selection: { anchor: edit.selectionStart, head: edit.selectionEnd },
        scrollIntoView: true,
      })
      v.focus()
    },
    replaceCurrentLine: (updater: (lineText: string) => string) => {
      const v = getView()
      if (!v) return
      const doc = v.state.doc.toString()
      const head = v.state.selection.main.head
      const edit = computeReplaceCurrentLine(doc, head, updater)
      v.dispatch({
        changes: { from: 0, to: doc.length, insert: edit.value },
        selection: { anchor: edit.selectionStart, head: edit.selectionEnd },
        scrollIntoView: true,
      })
      v.focus()
    },
    undo: () => {
      const v = getView()
      if (!v) return
      options.undo?.(v)
      v.focus()
    },
    redo: () => {
      const v = getView()
      if (!v) return
      options.redo?.(v)
      v.focus()
    },
    focus: () => getView()?.focus(),
    canUndo: options.canUndo ?? Boolean(options.undo),
    canRedo: options.canRedo ?? Boolean(options.redo),
  }
}

/**
 * React hook returning a memoized `MarkdownEditorAdapter` for a CodeMirror 6 `EditorView` ref.
 */
export function useCodeMirrorMarkdownAdapter(
  viewRef: React.RefObject<CodeMirrorViewLike | null>,
  options: CreateCodeMirrorMarkdownAdapterOptions = {}
): MarkdownEditorAdapter {
  const { undo, redo, canUndo, canRedo } = options

  return React.useMemo<MarkdownEditorAdapter>(
    () => ({
      getValue: () => viewRef.current?.state.doc.toString() ?? "",
      getSelectedText: () => {
        const v = viewRef.current
        if (!v) return ""
        const { from, to } = v.state.selection.main
        return v.state.doc.sliceString(from, to)
      },
      insertText: (text: string) =>
        createCodeMirrorMarkdownAdapter(viewRef.current, {
          undo,
          redo,
          canUndo,
          canRedo,
        }).insertText(text),
      wrapSelection: (before: string, after: string, defaultText?: string) =>
        createCodeMirrorMarkdownAdapter(viewRef.current, {
          undo,
          redo,
          canUndo,
          canRedo,
        }).wrapSelection(before, after, defaultText),
      replaceCurrentLine: (updater: (lineText: string) => string) =>
        createCodeMirrorMarkdownAdapter(viewRef.current, {
          undo,
          redo,
          canUndo,
          canRedo,
        }).replaceCurrentLine(updater),
      undo: () => {
        const v = viewRef.current
        if (!v) return
        undo?.(v)
        v.focus()
      },
      redo: () => {
        const v = viewRef.current
        if (!v) return
        redo?.(v)
        v.focus()
      },
      focus: () => viewRef.current?.focus(),
      canUndo: canUndo ?? Boolean(undo),
      canRedo: canRedo ?? Boolean(redo),
    }),
    [canRedo, canUndo, redo, undo, viewRef]
  )
}

/**
 * Generates CodeMirror `keymap.of(...)` bindings for `MarkdownToolbar` formatting shortcuts.
 */
export function createCodeMirrorMarkdownKeymap(
  adapter: MarkdownEditorAdapter,
  callbacks?: {
    onOpenLink?: () => void
    onOpenImage?: () => void
  }
): CodeMirrorKeyBindingLike[] {
  const bindings: CodeMirrorKeyBindingLike[] = []

  for (const action of TOOLBAR_ACTIONS) {
    if (!action.shortcut || action.id === "undo" || action.id === "redo") {
      continue
    }
    const cmKey = action.shortcut.replaceAll("+", "-")
    bindings.push({
      key: cmKey,
      run: () => {
        executeToolbarAction(adapter, action)
        return true
      },
    })
  }

  if (callbacks?.onOpenLink) {
    bindings.push({
      key: "Mod-K",
      run: () => {
        callbacks.onOpenLink?.()
        return true
      },
    })
  }

  if (callbacks?.onOpenImage) {
    bindings.push({
      key: "Mod-Alt-I",
      run: () => {
        callbacks.onOpenImage?.()
        return true
      },
    })
  }

  return bindings
}
