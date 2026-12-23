"use client"

import * as React from "react"
import { TOOLBAR_ACTIONS } from "../toolbar-config"
import type {
  MarkdownEditorAdapter,
  ToolbarActionDef,
  UploadedImage,
} from "../types"
import { syncImageReferences } from "../utils/image-tracker"
import {
  computeInsertText,
  computeListEnter,
  computeListTab,
  computeReplaceCurrentLine,
  computeWrapSelection,
  executeToolbarAction,
} from "./markdown-ops"
import type { TextEditResult } from "./types"

export interface UseTextareaMarkdownAdapterOptions {
  ref: React.RefObject<HTMLTextAreaElement | null>
  value: string
  onChange: (nextValue: string) => void
  images?: UploadedImage[]
  actions?: ToolbarActionDef[]
  onOpenLink?: () => void
  onOpenImage?: () => void
  onSave?: (value: string) => void
  maxHistory?: number
}

function matchesShortcut(e: React.KeyboardEvent, shortcut: string): boolean {
  const parts = shortcut.split("+").map((p) => p.trim().toLowerCase())
  const targetKey = parts[parts.length - 1]
  const wantsMod = parts.includes("mod")
  const wantsAlt = parts.includes("alt")
  const wantsShift = parts.includes("shift")

  const hasMod = e.metaKey || e.ctrlKey
  if (hasMod !== wantsMod) return false
  if (e.altKey !== wantsAlt) return false
  if (e.shiftKey !== wantsShift) return false

  return e.key.toLowerCase() === targetKey
}

/**
 * Zero-dependency Markdown editor adapter for any `<textarea>` or shadcn `<Textarea />`.
 * Provides undo/redo history, formatting shortcuts, list continuation, and live stats.
 */
export function useTextareaMarkdownAdapter({
  ref,
  value,
  onChange,
  images = [],
  actions = TOOLBAR_ACTIONS,
  onOpenLink,
  onOpenImage,
  onSave,
  maxHistory = 100,
}: UseTextareaMarkdownAdapterOptions) {
  const valueRef = React.useRef(value)

  React.useEffect(() => {
    valueRef.current = value
  }, [value])

  const [historyState, setHistoryState] = React.useState<{
    past: string[]
    future: string[]
  }>({ past: [], future: [] })

  const applyEdit = React.useCallback(
    (edit: TextEditResult, recordHistory = true) => {
      const prevValue = valueRef.current
      if (edit.value === prevValue) return
      if (recordHistory) {
        setHistoryState((h) => ({
          past: [...h.past.slice(-(maxHistory - 1)), prevValue],
          future: [],
        }))
      }
      valueRef.current = edit.value
      onChange(edit.value)
      requestAnimationFrame(() => {
        const el = ref.current
        if (!el) return
        el.focus()
        el.setSelectionRange(edit.selectionStart, edit.selectionEnd)
      })
    },
    [maxHistory, onChange, ref]
  )

  const handleTextareaChange = React.useCallback(
    (next: string) => {
      const prevValue = valueRef.current
      if (next !== prevValue) {
        setHistoryState((h) => ({
          past: [...h.past.slice(-(maxHistory - 1)), prevValue],
          future: [],
        }))
      }
      onChange(next)
    },
    [maxHistory, onChange]
  )

  const undo = React.useCallback(() => {
    setHistoryState((h) => {
      if (h.past.length === 0) return h
      const previous = h.past[h.past.length - 1]
      const nextPast = h.past.slice(0, -1)
      const nextFuture = [valueRef.current, ...h.future]
      valueRef.current = previous
      onChange(previous)
      requestAnimationFrame(() => ref.current?.focus())
      return { past: nextPast, future: nextFuture }
    })
  }, [onChange, ref])

  const redo = React.useCallback(() => {
    setHistoryState((h) => {
      if (h.future.length === 0) return h
      const next = h.future[0]
      const nextFuture = h.future.slice(1)
      const nextPast = [...h.past, valueRef.current]
      valueRef.current = next
      onChange(next)
      requestAnimationFrame(() => ref.current?.focus())
      return { past: nextPast, future: nextFuture }
    })
  }, [onChange, ref])

  const adapter = React.useMemo<MarkdownEditorAdapter>(
    () => ({
      getValue: () => valueRef.current,
      getSelectedText: () => {
        const el = ref.current
        if (!el) return ""
        return valueRef.current.slice(el.selectionStart, el.selectionEnd)
      },
      insertText: (text: string) => {
        const el = ref.current
        const start = el?.selectionStart ?? valueRef.current.length
        const end = el?.selectionEnd ?? valueRef.current.length
        applyEdit(computeInsertText(valueRef.current, start, end, text))
      },
      wrapSelection: (before: string, after: string, defaultText?: string) => {
        const el = ref.current
        const start = el?.selectionStart ?? valueRef.current.length
        const end = el?.selectionEnd ?? valueRef.current.length
        applyEdit(
          computeWrapSelection(
            valueRef.current,
            start,
            end,
            before,
            after,
            defaultText
          )
        )
      },
      replaceCurrentLine: (updater: (lineText: string) => string) => {
        const el = ref.current
        const cursor = el?.selectionEnd ?? valueRef.current.length
        applyEdit(
          computeReplaceCurrentLine(valueRef.current, cursor, updater)
        )
      },
      undo,
      redo,
      focus: () => ref.current?.focus(),
      canUndo: historyState.past.length > 0,
      canRedo: historyState.future.length > 0,
    }),
    [applyEdit, historyState.future.length, historyState.past.length, redo, ref, undo]
  )

  const onKeyDown = React.useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      const el = e.currentTarget
      const start = el.selectionStart
      const end = el.selectionEnd

      if (e.key === "Enter" && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const listEdit = computeListEnter(valueRef.current, start, end)
        if (listEdit) {
          e.preventDefault()
          applyEdit(listEdit)
          return
        }
      }

      if (e.key === "Tab" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const tabEdit = computeListTab(valueRef.current, end, e.shiftKey)
        if (tabEdit) {
          e.preventDefault()
          applyEdit(tabEdit)
          return
        }
      }

      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "k") {
        if (onOpenLink) {
          e.preventDefault()
          onOpenLink()
          return
        }
      }

      if ((e.metaKey || e.ctrlKey) && e.altKey && !e.shiftKey && e.key.toLowerCase() === "i") {
        if (onOpenImage) {
          e.preventDefault()
          onOpenImage()
          return
        }
      }

      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "s") {
        if (onSave) {
          e.preventDefault()
          onSave(valueRef.current)
          return
        }
      }

      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.shiftKey && e.key.toLowerCase() === "z") {
        e.preventDefault()
        redo()
        return
      }

      for (const action of actions) {
        if (action.shortcut && matchesShortcut(e, action.shortcut)) {
          e.preventDefault()
          executeToolbarAction(adapter, action)
          return
        }
      }
    },
    [actions, adapter, applyEdit, onOpenImage, onOpenLink, onSave, redo]
  )

  const stats = React.useMemo(() => {
    const chars = value.length
    const words = value.trim() ? value.trim().split(/\s+/).length : 0
    const lines = value ? value.split("\n").length : 0
    const { referencedCount, unusedCount } = syncImageReferences(
      value,
      images
    )
    return {
      lines,
      words,
      chars,
      referencedCount,
      unusedCount,
      totalImages: images.length,
    }
  }, [value, images])

  return {
    adapter,
    stats,
    onChange: handleTextareaChange,
    textareaProps: {
      onKeyDown,
    },
  }
}
