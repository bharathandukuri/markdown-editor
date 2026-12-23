import * as React from "react"
import { EditorView } from "@codemirror/view"
import type { MarkdownViewMode } from "@/components/markdown-editor"

export interface UseScrollSyncOptions {
  mode: MarkdownViewMode
  enabled: boolean
}

export function useScrollSync({ mode, enabled }: UseScrollSyncOptions) {
  const editorRef = React.useRef<EditorView | null>(null)
  const previewRef = React.useRef<HTMLDivElement | null>(null)
  const cleanupRef = React.useRef<(() => void) | null>(null)
  const focusOnMount = React.useRef(false)
  const lock = React.useRef(0)

  const modeRef = React.useRef(mode)
  modeRef.current = mode
  const enabledRef = React.useRef(enabled)
  enabledRef.current = enabled

  const blocks = () =>
    Array.from(
      previewRef.current?.querySelectorAll<HTMLElement>(
        ":scope .typeset > [data-line]"
      ) ?? []
    )
  const lineOf = (el: HTMLElement) => Number(el.dataset.line)

  const syncPreviewToEditor = React.useCallback(() => {
    const ed = editorRef.current
    const pv = previewRef.current
    if (
      !ed ||
      !pv ||
      !enabledRef.current ||
      modeRef.current !== "split" ||
      performance.now() < lock.current
    ) {
      return
    }
    const bl = blocks()
    if (!bl.length) return
    const scroller = ed.scrollDOM
    const top = scroller.scrollTop
    const atEnd = top + scroller.clientHeight >= scroller.scrollHeight - 4
    let y: number
    if (atEnd && top > 0) {
      y = pv.scrollHeight
    } else {
      const topBlock = ed.lineBlockAtHeight(top)
      const l = ed.state.doc.lineAt(topBlock.from).number
      const lt = topBlock.top
      const lh = topBlock.height || 24
      const line = l + Math.max(0, Math.min(1, (top - lt) / lh))
      let i = 0
      bl.forEach((b, k) => {
        if (lineOf(b) <= line) i = k
      })
      const l0 = lineOf(bl[i])
      const l1 = i + 1 < bl.length ? lineOf(bl[i + 1]) : ed.state.doc.lines + 1
      const f = Math.max(0, Math.min(1, (line - l0) / Math.max(1, l1 - l0)))
      y = bl[i].offsetTop + f * bl[i].offsetHeight - 24
    }
    lock.current = performance.now() + 120
    pv.scrollTop = y
  }, [])

  const syncEditorToPreview = React.useCallback(() => {
    const ed = editorRef.current
    const pv = previewRef.current
    if (
      !ed ||
      !pv ||
      !enabledRef.current ||
      modeRef.current !== "split" ||
      performance.now() < lock.current
    ) {
      return
    }
    const bl = blocks()
    if (!bl.length) return
    const scroller = ed.scrollDOM
    lock.current = performance.now() + 120
    if (
      pv.scrollTop + pv.clientHeight >= pv.scrollHeight - 4 &&
      pv.scrollTop > 0
    ) {
      scroller.scrollTop = scroller.scrollHeight
      return
    }
    const st = pv.scrollTop + 24
    let i = 0
    bl.forEach((b, k) => {
      if (b.offsetTop <= st) i = k
    })
    const l0 = lineOf(bl[i])
    const l1 = i + 1 < bl.length ? lineOf(bl[i + 1]) : ed.state.doc.lines + 1
    const f = Math.max(
      0,
      Math.min(1, (st - bl[i].offsetTop) / Math.max(1, bl[i].offsetHeight))
    )
    const line = l0 + f * (l1 - l0)
    const base = Math.min(
      Math.max(1, Math.floor(line)),
      ed.state.doc.lines
    )
    const block = ed.lineBlockAt(ed.state.doc.line(base).from)
    scroller.scrollTop = block.top + (line - base) * block.height
  }, [])

  const handleEditorReady = React.useCallback(
    (ed: EditorView) => {
      cleanupRef.current?.()
      editorRef.current = ed
      const scroller = ed.scrollDOM
      const onScroll = () => syncPreviewToEditor()
      scroller.addEventListener("scroll", onScroll, { passive: true })
      cleanupRef.current = () => {
        scroller.removeEventListener("scroll", onScroll)
        if (editorRef.current === ed) editorRef.current = null
      }
      if (focusOnMount.current) {
        focusOnMount.current = false
        ed.focus()
      }
    },
    [syncPreviewToEditor]
  )

  const jumpTo = React.useCallback((line: number) => {
    const ed = editorRef.current
    if (ed && modeRef.current !== "preview") {
      const targetLine = ed.state.doc.line(
        Math.min(Math.max(1, line), ed.state.doc.lines)
      )
      ed.dispatch({
        selection: { anchor: targetLine.from },
        effects: EditorView.scrollIntoView(targetLine.from, {
          y: "start",
          yMargin: 16,
        }),
      })
      ed.focus()
    }
    if (
      modeRef.current !== "edit" &&
      (modeRef.current === "preview" || !enabledRef.current)
    ) {
      let target: HTMLElement | undefined
      blocks().forEach((b) => {
        if (lineOf(b) <= line) target = b
      })
      if (target && previewRef.current) {
        previewRef.current.scrollTo({
          top: target.offsetTop - 24,
          behavior: "smooth",
        })
      }
    }
  }, [])

  return {
    editorRef,
    previewRef,
    focusOnMount,
    handleEditorReady,
    syncEditorToPreview,
    jumpTo,
  }
}
