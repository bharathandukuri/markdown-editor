import * as React from "react"
import { Compartment, EditorState, type Extension } from "@codemirror/state"
import {
  EditorView,
  drawSelection,
  dropCursor,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
  placeholder as cmPlaceholder,
  type KeyBinding,
} from "@codemirror/view"
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
  redo as cmRedo,
  undo as cmUndo,
} from "@codemirror/commands"
import { markdown, markdownLanguage } from "@codemirror/lang-markdown"
import {
  HighlightStyle,
  bracketMatching,
  foldGutter,
  foldKeymap,
  syntaxHighlighting,
} from "@codemirror/language"
import { search, searchKeymap } from "@codemirror/search"
import { tags } from "@lezer/highlight"
import { cn } from "@/lib/utils"

export interface CodeMirrorEditorOptions {
  fontSize?: number
  lineHeight?: number
  wordWrap?: boolean
  lineNumbers?: boolean
}

export interface CodeMirrorEditorRef {
  getView: () => EditorView | null
  getValue: () => string
  setValue: (value: string) => void
  focus: () => void
  hasFocus: () => boolean
  getSelectedText: () => string
  insertText: (text: string) => void
  wrapSelection: (before: string, after: string, defaultText?: string) => void
  replaceCurrentLine: (updater: (lineText: string) => string) => void
  undo: () => void
  redo: () => void
}

export interface CodeMirrorEditorProps {
  value?: string
  defaultValue?: string
  onChange?: (value: string) => void
  onBlur?: () => void
  path?: string
  readOnly?: boolean
  height?: string | number
  placeholder?: string
  options?: CodeMirrorEditorOptions
  keybindings?: KeyBinding[]
  onReady?: (view: EditorView) => void
  theme?: "light" | "dark" | "auto"
  className?: string
  bordered?: boolean
}

const lightHighlight = HighlightStyle.define([
  { tag: tags.heading, color: "#0d746e", fontWeight: "700" },
  { tag: tags.strong, fontWeight: "700" },
  { tag: tags.emphasis, fontStyle: "italic" },
  { tag: tags.strikethrough, textDecoration: "line-through", color: "#8a94a3" },
  { tag: tags.link, color: "#1d64d8", textDecoration: "underline" },
  { tag: tags.url, color: "#1d64d8" },
  { tag: tags.monospace, color: "#b45309" },
  { tag: tags.quote, color: "#64748b", fontStyle: "italic" },
  { tag: tags.list, color: "#0d746e", fontWeight: "600" },
  { tag: tags.contentSeparator, color: "#94a3b8" },
  { tag: tags.comment, color: "#8a94a3" },
  { tag: tags.meta, color: "#8a94a3" },
  { tag: tags.processingInstruction, color: "#0f766e" },
])

const darkHighlight = HighlightStyle.define([
  { tag: tags.heading, color: "#4fd1c5", fontWeight: "700" },
  { tag: tags.strong, fontWeight: "700" },
  { tag: tags.emphasis, fontStyle: "italic" },
  { tag: tags.strikethrough, textDecoration: "line-through", color: "#6b7685" },
  { tag: tags.link, color: "#7cb3ff", textDecoration: "underline" },
  { tag: tags.url, color: "#7cb3ff" },
  { tag: tags.monospace, color: "#f6ad7b" },
  { tag: tags.quote, color: "#94a3b8", fontStyle: "italic" },
  { tag: tags.list, color: "#4fd1c5", fontWeight: "600" },
  { tag: tags.contentSeparator, color: "#64748b" },
  { tag: tags.comment, color: "#6b7685" },
  { tag: tags.meta, color: "#6b7685" },
  { tag: tags.processingInstruction, color: "#5eead4" },
])

function buildTheme(isDark: boolean, fontSize: number, lineHeight: number, showLineNumbers: boolean): Extension {
  return [
    EditorView.theme(
      {
        "&": {
          height: "100%",
          backgroundColor: "transparent",
          color: "var(--foreground)",
          fontSize: `${fontSize}px`,
        },
        "&.cm-focused": {
          outline: "none",
        },
        ".cm-scroller": {
          overflow: "auto",
          fontFamily: '"Geist Mono Variable", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
          lineHeight: `${lineHeight}px`,
        },
        ".cm-content": {
          padding: showLineNumbers ? "14px 16px 80px 4px" : "14px 20px 80px 20px",
          caretColor: isDark ? "#5eead4" : "#0d746e",
        },
        ".cm-cursor, .cm-dropCursor": {
          borderLeftColor: isDark ? "#5eead4" : "#0d746e",
          borderLeftWidth: "2px",
        },
        ".cm-activeLine": {
          backgroundColor: isDark
            ? "rgba(148, 163, 184, 0.06)"
            : "rgba(15, 23, 42, 0.035)",
        },
        "&:not(.cm-focused) .cm-activeLine": {
          backgroundColor: "transparent",
        },
        ".cm-selectionBackground, &.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground": {
          backgroundColor: isDark
            ? "rgba(56, 189, 248, 0.28)"
            : "rgba(37, 99, 235, 0.2)",
        },
        "&:not(.cm-focused) > .cm-scroller > .cm-selectionLayer .cm-selectionBackground": {
          backgroundColor: isDark
            ? "rgba(148, 163, 184, 0.18)"
            : "rgba(15, 23, 42, 0.12)",
        },
        ".cm-content ::selection": {
          backgroundColor: isDark
            ? "rgba(56, 189, 248, 0.28)"
            : "rgba(37, 99, 235, 0.2)",
        },
        ".cm-gutters": {
          backgroundColor: "transparent",
          borderRight: "none",
          color: isDark ? "rgba(148, 163, 184, 0.4)" : "rgba(100, 116, 139, 0.45)",
          paddingLeft: "8px",
        },
        ".cm-activeLineGutter": {
          backgroundColor: "transparent",
          color: "var(--muted-foreground)",
        },
        ".cm-placeholder": {
          color: "var(--muted-foreground)",
        },
        ".cm-panels": {
          backgroundColor: "var(--card)",
          color: "var(--foreground)",
          borderBottom: "1px solid var(--border)",
        },
      },
      { dark: isDark }
    ),
    syntaxHighlighting(isDark ? darkHighlight : lightHighlight),
  ]
}

// Preserve undo/redo history across view-mode toggles (e.g. split -> preview -> split)
const stateCache = new Map<string, { state: EditorState; content: string }>()

export const CodeMirrorEditor = React.forwardRef<
  CodeMirrorEditorRef,
  CodeMirrorEditorProps
>(function CodeMirrorEditor(
  {
    value,
    defaultValue = "",
    onChange,
    onBlur,
    path,
    readOnly = false,
    height = "100%",
    placeholder,
    options,
    keybindings,
    onReady,
    theme = "auto",
    className,
    bordered,
  },
  ref
) {
  const hostRef = React.useRef<HTMLDivElement>(null)
  const viewRef = React.useRef<EditorView | null>(null)
  const [domDark, setDomDark] = React.useState(() =>
    typeof document !== "undefined" &&
    document.documentElement.classList.contains("dark")
  )
  React.useEffect(() => {
    if (theme !== "auto" || typeof document === "undefined") return
    const el = document.documentElement
    const sync = () => setDomDark(el.classList.contains("dark"))
    sync()
    const obs = new MutationObserver(sync)
    obs.observe(el, { attributes: true, attributeFilter: ["class"] })
    return () => obs.disconnect()
  }, [theme])
  const isDark = theme === "dark" ? true : theme === "light" ? false : domDark

  const onChangeRef = React.useRef(onChange)
  onChangeRef.current = onChange
  const onBlurRef = React.useRef(onBlur)
  onBlurRef.current = onBlur
  const onReadyRef = React.useRef(onReady)
  onReadyRef.current = onReady
  const keybindingsRef = React.useRef(keybindings)
  keybindingsRef.current = keybindings

  const themeComp = React.useRef(new Compartment())
  const readOnlyComp = React.useRef(new Compartment())
  const wrapComp = React.useRef(new Compartment())
  const gutterComp = React.useRef(new Compartment())
  const placeholderComp = React.useRef(new Compartment())
  const keymapComp = React.useRef(new Compartment())

  const fontSize = options?.fontSize ?? 14
  const lineHeight = options?.lineHeight ?? Math.round(fontSize * 1.75)
  const wordWrap = options?.wordWrap ?? true
  const showLineNumbers = options?.lineNumbers ?? true

  React.useImperativeHandle(
    ref,
    () => ({
      getView: () => viewRef.current,
      getValue: () => viewRef.current?.state.doc.toString() ?? "",
      setValue: (val: string) => {
        const view = viewRef.current
        if (!view) return
        const cur = view.state.doc.toString()
        if (cur !== val) {
          view.dispatch({ changes: { from: 0, to: cur.length, insert: val } })
        }
      },
      focus: () => viewRef.current?.focus(),
      hasFocus: () => viewRef.current?.hasFocus ?? false,
      getSelectedText: () => {
        const view = viewRef.current
        if (!view) return ""
        const { from, to } = view.state.selection.main
        return view.state.sliceDoc(from, to)
      },
      insertText: (text: string) => {
        const view = viewRef.current
        if (!view) return
        const { from, to } = view.state.selection.main
        view.dispatch({
          changes: { from, to, insert: text },
          selection: { anchor: from + text.length },
          scrollIntoView: true,
        })
        view.focus()
      },
      wrapSelection: (before: string, after: string, defaultText = "text") => {
        const view = viewRef.current
        if (!view) return
        const { from, to } = view.state.selection.main
        const selected = view.state.sliceDoc(from, to)
        const trimmed = before.trim() === "" || after.trim() === ""

        // Toggle off if markers surround selection...
        if (
          !trimmed &&
          selected &&
          from >= before.length &&
          view.state.sliceDoc(from - before.length, from) === before &&
          view.state.sliceDoc(to, to + after.length) === after
        ) {
          view.dispatch({
            changes: { from: from - before.length, to: to + after.length, insert: selected },
            selection: { anchor: from - before.length, head: to - before.length },
          })
          view.focus()
          return
        }

        // ...or are inside selection
        if (
          !trimmed &&
          selected.length >= before.length + after.length &&
          selected.startsWith(before) &&
          selected.endsWith(after)
        ) {
          const inner = selected.slice(before.length, selected.length - after.length)
          view.dispatch({
            changes: { from, to, insert: inner },
            selection: { anchor: from, head: from + inner.length },
          })
          view.focus()
          return
        }

        const textToWrap = selected || defaultText
        const next = `${before}${textToWrap}${after}`
        view.dispatch({
          changes: { from, to, insert: next },
          selection: {
            anchor: from + before.length,
            head: from + before.length + textToWrap.length,
          },
          scrollIntoView: true,
        })
        view.focus()
      },
      replaceCurrentLine: (updater: (lineText: string) => string) => {
        const view = viewRef.current
        if (!view) return
        const line = view.state.doc.lineAt(view.state.selection.main.head)
        const next = updater(line.text)
        view.dispatch({
          changes: { from: line.from, to: line.to, insert: next },
          selection: { anchor: line.from + next.length },
          scrollIntoView: true,
        })
        view.focus()
      },
      undo: () => {
        if (viewRef.current) cmUndo(viewRef.current)
      },
      redo: () => {
        if (viewRef.current) cmRedo(viewRef.current)
      },
    }),
    []
  )

  const initialDoc = value ?? defaultValue

  React.useEffect(() => {
    const parent = hostRef.current
    if (!parent) return

    const buildKeymap = () =>
      keymap.of([
        ...(keybindingsRef.current ?? []),
        ...searchKeymap,
        ...defaultKeymap,
        ...historyKeymap,
        ...foldKeymap,
        indentWithTab,
      ])

    const cached = path ? stateCache.get(path) : undefined
    let startState: EditorState

    if (cached && cached.content === initialDoc) {
      startState = cached.state
    } else {
      startState = EditorState.create({
        doc: initialDoc,
        extensions: [
          history(),
          drawSelection(),
          dropCursor(),
          highlightActiveLine(),
          highlightActiveLineGutter(),
          bracketMatching(),
          markdown({ base: markdownLanguage }),
          search({ top: true }),
          themeComp.current.of(buildTheme(isDark, fontSize, lineHeight, showLineNumbers)),
          readOnlyComp.current.of([EditorState.readOnly.of(readOnly), EditorView.editable.of(!readOnly)]),
          wrapComp.current.of(wordWrap ? EditorView.lineWrapping : []),
          gutterComp.current.of(showLineNumbers ? [lineNumbers(), foldGutter()] : []),
          placeholderComp.current.of(placeholder ? cmPlaceholder(placeholder) : []),
          keymapComp.current.of(buildKeymap()),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) {
              onChangeRef.current?.(update.state.doc.toString())
            }
          }),
          EditorView.domEventHandlers({
            blur: () => {
              onBlurRef.current?.()
            },
          }),
        ],
      })
    }

    const view = new EditorView({ state: startState, parent })

    if (cached && cached.content === initialDoc) {
      view.dispatch({
        effects: [
          themeComp.current.reconfigure(buildTheme(isDark, fontSize, lineHeight, showLineNumbers)),
          readOnlyComp.current.reconfigure([EditorState.readOnly.of(readOnly), EditorView.editable.of(!readOnly)]),
          wrapComp.current.reconfigure(wordWrap ? EditorView.lineWrapping : []),
          gutterComp.current.reconfigure(showLineNumbers ? [lineNumbers(), foldGutter()] : []),
          placeholderComp.current.reconfigure(placeholder ? cmPlaceholder(placeholder) : []),
          keymapComp.current.reconfigure(buildKeymap()),
        ],
      })
    }

    viewRef.current = view
    onReadyRef.current?.(view)

    return () => {
      if (path) {
        stateCache.set(path, { state: view.state, content: view.state.doc.toString() })
      }
      view.destroy()
      if (viewRef.current === view) viewRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path])

  // Sync controlled value changes (e.g. task-checkbox toggle in preview)
  React.useEffect(() => {
    const view = viewRef.current
    if (!view || value === undefined) return
    const cur = view.state.doc.toString()
    if (cur !== value) {
      const sel = view.state.selection.main
      const clampedAnchor = Math.min(sel.anchor, value.length)
      const clampedHead = Math.min(sel.head, value.length)
      view.dispatch({
        changes: { from: 0, to: cur.length, insert: value },
        selection: { anchor: clampedAnchor, head: clampedHead },
      })
    }
  }, [value])

  React.useEffect(() => {
    viewRef.current?.dispatch({
      effects: themeComp.current.reconfigure(buildTheme(isDark, fontSize, lineHeight, showLineNumbers)),
    })
  }, [isDark, fontSize, lineHeight, showLineNumbers])

  React.useEffect(() => {
    viewRef.current?.dispatch({
      effects: readOnlyComp.current.reconfigure([EditorState.readOnly.of(readOnly), EditorView.editable.of(!readOnly)]),
    })
  }, [readOnly])

  React.useEffect(() => {
    viewRef.current?.dispatch({
      effects: wrapComp.current.reconfigure(wordWrap ? EditorView.lineWrapping : []),
    })
  }, [wordWrap])

  React.useEffect(() => {
    viewRef.current?.dispatch({
      effects: gutterComp.current.reconfigure(showLineNumbers ? [lineNumbers(), foldGutter()] : []),
    })
  }, [showLineNumbers])

  React.useEffect(() => {
    viewRef.current?.dispatch({
      effects: placeholderComp.current.reconfigure(placeholder ? cmPlaceholder(placeholder) : []),
    })
  }, [placeholder])

  React.useEffect(() => {
    if (!viewRef.current) return
    viewRef.current.dispatch({
      effects: keymapComp.current.reconfigure(
        keymap.of([
          ...(keybindings ?? []),
          ...searchKeymap,
          ...defaultKeymap,
          ...historyKeymap,
          ...foldKeymap,
          indentWithTab,
        ])
      ),
    })
  }, [keybindings])

  const isFullHeight = height === "100%"
  const showBorder = bordered !== undefined ? bordered : !isFullHeight

  return (
    <div
      style={{
        height: typeof height === "number" ? `${height}px` : height,
        maxHeight: typeof height === "number" ? `${height}px` : height === "100%" ? "100%" : height,
      }}
      className={cn(
        "relative flex h-full max-h-full min-h-0 min-w-0 w-full flex-col overflow-hidden bg-transparent",
        showBorder && "rounded-md border border-border/80",
        className
      )}
    >
      <div ref={hostRef} className="h-full min-h-0 w-full flex-1 overflow-hidden" />
    </div>
  )
})
