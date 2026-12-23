"use client"

import * as React from "react"
import type { MarkdownEditorAdapter } from "../types"
import { computeWrapSelection } from "./markdown-ops"

export interface MonacoPositionLike {
  lineNumber: number
  column: number
}

export interface MonacoSelectionLike {
  startLineNumber: number
  startColumn: number
  endLineNumber: number
  endColumn: number
}

export interface MonacoModelLike {
  getValue(): string
  getValueInRange(range: MonacoSelectionLike): string
  getOffsetAt(position: MonacoPositionLike): number
  getPositionAt(offset: number): MonacoPositionLike
}

export interface MonacoEditorLike {
  getModel(): MonacoModelLike | null
  getSelection(): MonacoSelectionLike | null
  executeEdits(
    source: string,
    edits: Array<{
      range: MonacoSelectionLike
      text: string | null
      forceMoveMarkers?: boolean
    }>
  ): boolean
  setSelection(selection: MonacoSelectionLike): void
  pushUndoStop(): boolean
  trigger(source: string, handlerId: string, payload?: unknown): void
  focus(): void
}

function toFullModelRange(model: MonacoModelLike): MonacoSelectionLike {
  const endPos = model.getPositionAt(model.getValue().length)
  return {
    startLineNumber: 1,
    startColumn: 1,
    endLineNumber: endPos.lineNumber,
    endColumn: endPos.column,
  }
}

function applyMonacoEdit(
  editor: MonacoEditorLike,
  edit: { value: string; selectionStart: number; selectionEnd: number }
) {
  const model = editor.getModel()
  if (!model) return

  editor.pushUndoStop()
  editor.executeEdits("markdown-toolbar", [
    {
      range: toFullModelRange(model),
      text: edit.value,
      forceMoveMarkers: true,
    },
  ])
  editor.pushUndoStop()

  const startPos = model.getPositionAt(edit.selectionStart)
  const endPos = model.getPositionAt(edit.selectionEnd)
  editor.setSelection({
    startLineNumber: startPos.lineNumber,
    startColumn: startPos.column,
    endLineNumber: endPos.lineNumber,
    endColumn: endPos.column,
  })
  editor.focus()
}

/**
 * Adapter factory connecting a Monaco Editor (`editor.IStandaloneCodeEditor`)
 * to `MarkdownToolbar` with zero forced `monaco-editor` runtime dependency.
 */
export function createMonacoMarkdownAdapter(
  editor: MonacoEditorLike | null | undefined,
  options: { canUndo?: boolean; canRedo?: boolean } = {}
): MarkdownEditorAdapter {
  return {
    getValue: () => editor?.getModel()?.getValue() ?? "",
    getSelectedText: () => {
      const model = editor?.getModel()
      const selection = editor?.getSelection()
      if (!model || !selection) return ""
      return model.getValueInRange(selection)
    },
    insertText: (text: string) => {
      if (!editor) return
      const model = editor.getModel()
      const selection = editor.getSelection()
      if (!model || !selection) return

      editor.pushUndoStop()
      editor.executeEdits("markdown-toolbar", [
        {
          range: selection,
          text,
          forceMoveMarkers: true,
        },
      ])
      editor.pushUndoStop()
      editor.focus()
    },
    wrapSelection: (before: string, after: string, defaultText?: string) => {
      if (!editor) return
      const model = editor.getModel()
      const selection = editor.getSelection()
      if (!model || !selection) return

      const doc = model.getValue()
      const from = model.getOffsetAt({
        lineNumber: selection.startLineNumber,
        column: selection.startColumn,
      })
      const to = model.getOffsetAt({
        lineNumber: selection.endLineNumber,
        column: selection.endColumn,
      })
      const edit = computeWrapSelection(doc, from, to, before, after, defaultText)
      applyMonacoEdit(editor, edit)
    },
    replaceCurrentLine: (updater: (lineText: string) => string) => {
      if (!editor) return
      const model = editor.getModel()
      const selection = editor.getSelection()
      if (!model || !selection) return

      const doc = model.getValue()
      const lines = doc.split("\n")
      const lineIdx = selection.startLineNumber - 1
      if (lineIdx < 0 || lineIdx >= lines.length) return

      const line = lines[lineIdx]
      const updated = updater(line)
      const range: MonacoSelectionLike = {
        startLineNumber: selection.startLineNumber,
        startColumn: 1,
        endLineNumber: selection.startLineNumber,
        endColumn: line.length + 1,
      }

      editor.pushUndoStop()
      editor.executeEdits("markdown-toolbar", [
        {
          range,
          text: updated,
          forceMoveMarkers: true,
        },
      ])
      editor.pushUndoStop()
      editor.setSelection({
        startLineNumber: selection.startLineNumber,
        startColumn: updated.length + 1,
        endLineNumber: selection.startLineNumber,
        endColumn: updated.length + 1,
      })
      editor.focus()
    },
    undo: () => {
      if (!editor) return
      editor.trigger("markdown-toolbar", "undo", null)
      editor.focus()
    },
    redo: () => {
      if (!editor) return
      editor.trigger("markdown-toolbar", "redo", null)
      editor.focus()
    },
    focus: () => editor?.focus(),
    canUndo: options.canUndo ?? true,
    canRedo: options.canRedo ?? true,
  }
}

/**
 * React hook returning a memoized `MarkdownEditorAdapter` for a Monaco Editor ref.
 */
export function useMonacoMarkdownAdapter(
  editorRef: React.RefObject<MonacoEditorLike | null>,
  options: { canUndo?: boolean; canRedo?: boolean } = {}
): MarkdownEditorAdapter {
  const { canUndo = true, canRedo = true } = options

  return React.useMemo<MarkdownEditorAdapter>(
    () => ({
      getValue: () => editorRef.current?.getModel()?.getValue() ?? "",
      getSelectedText: () =>
        createMonacoMarkdownAdapter(editorRef.current, {
          canUndo,
          canRedo,
        }).getSelectedText(),
      insertText: (text: string) =>
        createMonacoMarkdownAdapter(editorRef.current, {
          canUndo,
          canRedo,
        }).insertText(text),
      wrapSelection: (before: string, after: string, defaultText?: string) =>
        createMonacoMarkdownAdapter(editorRef.current, {
          canUndo,
          canRedo,
        }).wrapSelection(before, after, defaultText),
      replaceCurrentLine: (updater: (lineText: string) => string) =>
        createMonacoMarkdownAdapter(editorRef.current, {
          canUndo,
          canRedo,
        }).replaceCurrentLine(updater),
      undo: () =>
        createMonacoMarkdownAdapter(editorRef.current, {
          canUndo,
          canRedo,
        }).undo?.(),
      redo: () =>
        createMonacoMarkdownAdapter(editorRef.current, {
          canUndo,
          canRedo,
        }).redo?.(),
      focus: () => editorRef.current?.focus(),
      canUndo,
      canRedo,
    }),
    [canRedo, canUndo, editorRef]
  )
}
