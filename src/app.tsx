import * as React from "react"
import {
  Code2,
  Columns2,
  Download,
  Eye,
  FileCode2,
  FilePlus2,
  FolderOpen,
  Maximize2,
  PanelLeft,
  Printer,
  Settings as SettingsIcon,
  Sun,
  Upload,
  type LucideIcon,
} from "lucide-react"
import { AppHeader, VIEWS } from "@/components/app-header"
import type { CodeMirrorEditorOptions } from "@/components/codemirror-editor"
import { CommandPalette, type PaletteItem } from "@/components/command-palette"
import {
  MarkdownEditor,
  type MarkdownEditorValue,
  type MarkdownViewMode,
} from "@/components/markdown-editor"
import { MarkdownPreview } from "@/components/markdown-preview"
import type { UploadedImage } from "@/components/markdown-toolbar"
import { SettingsDialog } from "@/components/settings-dialog"
import { useSettings } from "@/components/settings"
import { Sidebar } from "@/components/sidebar"
import { SplitView } from "@/components/split-view"
import { useTheme } from "@/components/theme-provider"
import { Button } from "@/components/ui/button"
import { Kbd } from "@/components/ui/kbd"
import { Spinner } from "@/components/ui/spinner"
import { toast } from "sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useScrollSync } from "@/hooks/use-scroll-sync"
import { useStoredState } from "@/hooks/use-stored-state"
import { parseDocument, serializeDocument } from "@/lib/document-file"
import { noteTitle, slugifyFileName } from "@/lib/note-utils"
import {
  deleteNote,
  exportLibrary,
  getImages,
  isLibraryFile,
  listNotes,
  putImages,
  putNote,
  takeLegacyDraft,
  type NoteRecord,
} from "@/lib/notes-store"
import { WELCOME_NOTE } from "@/lib/welcome"

// File System Access API (Chromium): lets "Save" write back to the same .md file
interface FsHandle {
  name: string
  getFile(): Promise<File>
  createWritable(): Promise<{
    write(data: string): Promise<void>
    close(): Promise<void>
  }>
}
interface FsWindow {
  showOpenFilePicker?: (o: object) => Promise<FsHandle[]>
  showSaveFilePicker?: (o: object) => Promise<FsHandle>
}
const fsw = window as unknown as FsWindow
const MD_TYPES = [
  {
    description: "Markdown",
    accept: {
      "text/markdown": [".md", ".markdown"],
      "text/plain": [".txt"],
    },
  },
]
const isAbort = (e: unknown) => e instanceof DOMException && e.name === "AbortError"
const isMac = /Mac|iPhone|iPad/.test(navigator.platform)
const MOD = isMac ? "⌘" : "Ctrl"

const newRecord = (content = ""): NoteRecord => ({
  id: crypto.randomUUID(),
  content,
  createdAt: Date.now(),
  updatedAt: Date.now(),
  pinned: false,
})
const byRecent = (a: NoteRecord, b: NoteRecord) =>
  Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt

function downloadBlob(data: string, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }))
  Object.assign(document.createElement("a"), {
    href: url,
    download: name,
  }).click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function App() {
  const { theme, setTheme } = useTheme()
  const { settings } = useSettings()
  const [ready, setReady] = React.useState(false)
  const [notes, setNotes] = React.useState<NoteRecord[]>([])
  const [activeId, setActiveId] = React.useState("")
  const [images, setImages] = React.useState<UploadedImage[]>([])
  const [mode, setMode] = useStoredState<MarkdownViewMode>(
    "md-view-mode",
    "split"
  )
  const [sidebarOpen, setSidebarOpen] = useStoredState(
    "md-sidebar",
    window.innerWidth > 900
  )
  const [focus, setFocus] = React.useState(false)
  const [paletteOpen, setPaletteOpen] = React.useState(false)
  const [settingsOpen, setSettingsOpen] = React.useState(false)
  const [saveState, setSaveState] = React.useState<"saved" | "saving">("saved")
  const [printing, setPrinting_] = React.useState(false)

  // Refs mirror state so event handlers never see stale data
  const notesRef = React.useRef(notes)
  notesRef.current = notes
  const activeIdRef = React.useRef(activeId)
  activeIdRef.current = activeId
  const imagesRef = React.useRef(images)
  imagesRef.current = images
  const imagesCache = React.useRef(new Map<string, UploadedImage[]>())
  const handles = React.useRef(new Map<string, FsHandle>())
  const pending = React.useRef(new Set<string>())
  const imagesDirty = React.useRef(new Set<string>())
  const timer = React.useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  )
  const mdInput = React.useRef<HTMLInputElement>(null)
  const libInput = React.useRef<HTMLInputElement>(null)
  const printRootRef = React.useRef<HTMLDivElement>(null)
  const prevTitleRef = React.useRef(document.title)

  const {
    editorRef,
    previewRef,
    focusOnMount,
    handleEditorReady,
    syncEditorToPreview,
    jumpTo,
  } = useScrollSync({ mode, enabled: settings.syncScroll })

  const active = notes.find((n) => n.id === activeId)
  const value = React.useMemo<MarkdownEditorValue>(
    () => ({ content: active?.content ?? "", uploadedImages: images }),
    [active?.content, images]
  )
  const previewContent = React.useDeferredValue(value.content)
  const title = React.useMemo(
    () => noteTitle(active?.content ?? ""),
    [active?.content]
  )

  // ---------- persistence ----------
  const flush = React.useCallback(async () => {
    clearTimeout(timer.current)
    const ids = [...pending.current]
    pending.current.clear()
    for (const id of ids) {
      const rec = notesRef.current.find((n) => n.id === id)
      if (rec) await putNote(rec)
      if (imagesDirty.current.delete(id)) {
        await putImages(id, imagesCache.current.get(id) ?? [])
      }
    }
    setSaveState("saved")
  }, [])

  const schedule = React.useCallback(
    (id: string) => {
      pending.current.add(id)
      setSaveState("saving")
      clearTimeout(timer.current)
      timer.current = setTimeout(() => void flush(), 500)
    },
    [flush]
  )

  React.useEffect(() => {
    void (async () => {
      let list = await listNotes()
      if (list.length === 0) {
        const legacy = await takeLegacyDraft()
        const rec = newRecord(legacy ? legacy.content : WELCOME_NOTE)
        await putNote(rec)
        if (legacy?.images.length) {
          await putImages(rec.id, legacy.images)
          imagesCache.current.set(rec.id, legacy.images)
        }
        list = [rec]
      }
      const first = [...list].sort(byRecent)[0]
      const imgs =
        imagesCache.current.get(first.id) ?? (await getImages(first.id))
      imagesCache.current.set(first.id, imgs)
      setNotes(list)
      setActiveId(first.id)
      setImages(imgs)
      setReady(true)
    })()
  }, [])

  React.useEffect(() => {
    const hide = () => document.visibilityState === "hidden" && void flush()
    const warn = (e: BeforeUnloadEvent) => {
      if (pending.current.size) {
        void flush()
        e.preventDefault()
      }
    }
    document.addEventListener("visibilitychange", hide)
    window.addEventListener("beforeunload", warn)
    return () => {
      document.removeEventListener("visibilitychange", hide)
      window.removeEventListener("beforeunload", warn)
    }
  }, [flush])

  // ---------- note operations ----------
  const handleChange = React.useCallback(
    (v: MarkdownEditorValue) => {
      const id = activeIdRef.current
      if (!id) return
      if (v.uploadedImages !== imagesRef.current) {
        imagesCache.current.set(id, v.uploadedImages)
        imagesDirty.current.add(id)
        setImages(v.uploadedImages)
        schedule(id)
      }
      setNotes((ns) =>
        ns.map((n) =>
          n.id === id && n.content !== v.content
            ? { ...n, content: v.content, updatedAt: Date.now() }
            : n
        )
      )
      if (v.content !== notesRef.current.find((n) => n.id === id)?.content) {
        schedule(id)
      }
    },
    [schedule]
  )

  const selectNote = React.useCallback(
    async (id: string) => {
      if (id === activeIdRef.current) return
      await flush()
      const imgs = imagesCache.current.get(id) ?? (await getImages(id))
      imagesCache.current.set(id, imgs)
      setImages(imgs)
      setActiveId(id)
    },
    [flush]
  )

  const addNote = React.useCallback(
    async (content = "", imgs: UploadedImage[] = []) => {
      const rec = newRecord(content)
      imagesCache.current.set(rec.id, imgs)
      await putNote(rec)
      if (imgs.length) await putImages(rec.id, imgs)
      setNotes((ns) => [...ns, rec])
      focusOnMount.current = true
      await selectNote(rec.id)
      return rec
    },
    [focusOnMount, selectNote]
  )

  const newNote = React.useCallback(() => {
    const cur = notesRef.current.find((n) => n.id === activeIdRef.current)
    if (cur && !cur.content.trim() && imagesRef.current.length === 0) {
      editorRef.current?.focus()
      return
    }
    void addNote()
  }, [addNote, editorRef])

  const togglePin = (id: string) => {
    setNotes((ns) =>
      ns.map((n) => (n.id === id ? { ...n, pinned: !n.pinned } : n))
    )
    schedule(id)
  }

  const removeNote = async (id: string) => {
    await flush()
    const rec = notesRef.current.find((n) => n.id === id)
    if (!rec) return
    const imgs = imagesCache.current.get(id) ?? (await getImages(id))
    const order = [...notesRef.current].sort(byRecent)
    const rest = order.filter((n) => n.id !== id)
    if (id === activeIdRef.current) {
      if (rest.length) {
        await selectNote(
          rest[Math.min(order.findIndex((n) => n.id === id), rest.length - 1)]
            .id
        )
      } else {
        await addNote()
      }
    }
    await deleteNote(id)
    handles.current.delete(id)
    setNotes((ns) => ns.filter((n) => n.id !== id))
    toast("Note deleted", {
      description: noteTitle(rec.content),
      duration: 7000,
      action: {
        label: "Undo",
        onClick: () => {
          void (async () => {
            await putNote(rec)
            if (imgs.length) await putImages(id, imgs)
            imagesCache.current.set(id, imgs)
            setNotes((ns) => [...ns, rec])
            await selectNote(id)
          })()
        },
      },
    })
  }

  // ---------- files ----------
  const importFiles = async (files: { file: File; handle?: FsHandle }[]) => {
    let last: NoteRecord | undefined
    for (const { file, handle } of files) {
      try {
        const doc = parseDocument(await file.text())
        last = await addNote(doc.content, doc.uploadedImages)
        if (handle) handles.current.set(last.id, handle)
      } catch {
        toast.error("Could not import file", { description: file.name })
      }
    }
    if (last) {
      toast.success(
        files.length > 1 ? `Imported ${files.length} notes` : "Imported"
      )
    }
  }

  const openFiles = async () => {
    if (fsw.showOpenFilePicker) {
      try {
        const hs = await fsw.showOpenFilePicker({
          types: MD_TYPES,
          multiple: true,
        })
        await importFiles(
          await Promise.all(
            hs.map(async (h) => ({ file: await h.getFile(), handle: h }))
          )
        )
      } catch (e) {
        if (!isAbort(e)) {
          toast.error("Could not open file")
        }
      }
    } else {
      mdInput.current?.click()
    }
  }

  const exportNote = async (saveAs = false) => {
    const id = activeIdRef.current
    const rec = notesRef.current.find((n) => n.id === id)
    if (!rec) return
    const text = serializeDocument({
      content: rec.content,
      uploadedImages: imagesRef.current,
    })
    const name = slugifyFileName(noteTitle(rec.content))
    try {
      if (fsw.showSaveFilePicker) {
        let h = handles.current.get(id)
        if (!h || saveAs) {
          h = await fsw.showSaveFilePicker({
            suggestedName: h?.name ?? name,
            types: MD_TYPES,
          })
          handles.current.set(id, h)
        }
        const w = await h.createWritable()
        await w.write(text)
        await w.close()
        toast.success("Saved to file", {
          description: `${h.name} — images included`,
        })
      } else {
        downloadBlob(text, name, "text/markdown")
        toast.success("Downloaded", {
          description: `${name} — images included`,
        })
      }
    } catch (e) {
      if (!isAbort(e)) {
        toast.error("Could not save file", { description: String(e) })
      }
    }
  }

  const exportAll = async () => {
    await flush()
    downloadBlob(
      JSON.stringify(await exportLibrary(notesRef.current)),
      `notes-library-${new Date().toISOString().slice(0, 10)}.json`,
      "application/json"
    )
    toast.success("Library exported", {
      description: `${notesRef.current.length} notes, images included`,
    })
  }

  const importLibrary = async (file: File) => {
    try {
      const data: unknown = JSON.parse(await file.text())
      if (!isLibraryFile(data)) throw new Error("Not a notes library file")
      const taken = new Set(notesRef.current.map((n) => n.id))
      const added: NoteRecord[] = []
      for (const n of data.notes) {
        const { images: imgs, ...rec } = n
        const id = taken.has(rec.id) ? crypto.randomUUID() : rec.id
        const record = { ...rec, id }
        await putNote(record)
        if (imgs?.length) await putImages(id, imgs)
        imagesCache.current.set(id, imgs ?? [])
        added.push(record)
      }
      setNotes((ns) => [...ns, ...added])
      toast.success("Library imported", {
        description: `${added.length} notes added`,
      })
    } catch (e) {
      toast.error("Could not import library", {
        description: e instanceof Error ? e.message : String(e),
      })
    }
  }

  const printNote = React.useCallback(async () => {
    const rec = notesRef.current.find((n) => n.id === activeIdRef.current)
    prevTitleRef.current = document.title
    if (rec) {
      document.title = noteTitle(rec.content)
    }
    setPrinting_(true)

    try {
      await document.fonts.ready
    } catch {
      /* ignore */
    }

    // Wait for Mermaid diagrams & Shiki code blocks inside the print preview to render
    const deadline = performance.now() + 2000
    while (performance.now() < deadline) {
      await new Promise((r) => requestAnimationFrame(r))
      const pendingDiagrams = printRootRef.current?.querySelectorAll(
        '[data-slot="mermaid-renderer"] [role="status"]'
      )
      if (!pendingDiagrams || pendingDiagrams.length === 0) break
      await new Promise((r) => setTimeout(r, 80))
    }
    await new Promise((r) => requestAnimationFrame(r))
    window.print()
  }, [])

  React.useEffect(() => {
    const done = () => {
      document.title = prevTitleRef.current || "Markdown Editor"
      setPrinting_(false)
    }
    window.addEventListener("afterprint", done)
    return () => window.removeEventListener("afterprint", done)
  }, [])

  // ---------- preview interactions ----------
  const toggleTask = React.useCallback(
    (line: number) => {
      const rec = notesRef.current.find((n) => n.id === activeIdRef.current)
      if (!rec) return
      const lines = rec.content.split("\n")
      const re = /^(\s*(?:[-*+]|\d+[.)])\s+\[)([ xX])(\])/
      if (!re.test(lines[line - 1] ?? "")) return
      lines[line - 1] = lines[line - 1].replace(
        re,
        (_m, a, b, c) => `${a}${b === " " ? "x" : " "}${c}`
      )
      handleChange({ content: lines.join("\n"), uploadedImages: imagesRef.current })
    },
    [handleChange]
  )

  // ---------- global shortcuts, drag & drop ----------
  const actions = React.useRef({ exportNote, printNote, newNote, openFiles, importFiles })
  actions.current = { exportNote, printNote, newNote, openFiles, importFiles }
  const sidebarRef = React.useRef(sidebarOpen)
  sidebarRef.current = sidebarOpen

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return
      const target = e.target as HTMLElement | null
      if (e.key === "Escape") {
        setFocus(false)
        return
      }
      if (
        !target?.closest(".cm-editor") &&
        target?.closest(
          "input, textarea, select, [role='dialog'], [data-slot='dialog-content']"
        )
      ) {
        return
      }
      const mod = e.ctrlKey || e.metaKey
      const k = e.key.toLowerCase()
      if (mod && !e.altKey && k === "s") {
        e.preventDefault()
        void actions.current.exportNote(e.shiftKey)
      } else if (mod && !e.altKey && !e.shiftKey && k === "p") {
        e.preventDefault()
        setPaletteOpen((o) => !o)
      } else if (mod && k === "\\") {
        e.preventDefault()
        setSidebarOpen(!sidebarRef.current)
      } else if (e.altKey && !mod && k === "n") {
        e.preventDefault()
        actions.current.newNote()
      } else if (e.altKey && !mod && k === "p") {
        e.preventDefault()
        void actions.current.printNote()
      } else if (e.altKey && !mod && k === "z") {
        e.preventDefault()
        setFocus((f) => !f)
      } else if (e.altKey && !mod && ["1", "2", "3"].includes(e.key)) {
        e.preventDefault()
        setMode(VIEWS[Number(e.key) - 1].id)
      }
    }
    const over = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes("Files")) e.preventDefault()
    }
    const drop = (e: DragEvent) => {
      if (e.defaultPrevented) return
      const files = Array.from(e.dataTransfer?.files ?? []).filter((f) =>
        /\.(md|markdown|txt)$/i.test(f.name)
      )
      e.preventDefault()
      if (files.length) {
        void actions.current.importFiles(files.map((file) => ({ file })))
      }
    }
    window.addEventListener("keydown", onKey)
    window.addEventListener("dragover", over)
    window.addEventListener("drop", drop)
    return () => {
      window.removeEventListener("keydown", onKey)
      window.removeEventListener("dragover", over)
      window.removeEventListener("drop", drop)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ---------- command palette ----------
  const paletteItems = React.useMemo<PaletteItem[]>(() => {
    if (!paletteOpen) return []
    const cmd = (
      id: string,
      label: string,
      icon: LucideIcon,
      run: () => void,
      shortcut?: string,
      hint?: string
    ): PaletteItem => ({ id, label, hint, icon, run, shortcut, group: "Commands" })
    const themes = { light: "dark", dark: "system", system: "light" } as const
    return [
      ...[...notes].sort(byRecent).map(
        (n): PaletteItem => ({
          id: n.id,
          label: noteTitle(n.content),
          group: "Notes",
          run: () => void selectNote(n.id),
        })
      ),
      cmd("new", "New note", FilePlus2, newNote, "Alt N"),
      cmd("open", "Import Markdown files…", FolderOpen, () => void openFiles()),
      cmd(
        "save",
        "Save as .md",
        FileCode2,
        () => void exportNote(),
        `${MOD} S`,
        "Markdown file with embedded images"
      ),
      cmd(
        "pdf",
        "Save as PDF",
        Printer,
        () => void printNote(),
        "Alt P",
        "Print or export formatted PDF"
      ),
      cmd("v-edit", "View: Editor only", Code2, () => setMode("edit"), "Alt 1"),
      cmd("v-split", "View: Split", Columns2, () => setMode("split"), "Alt 2"),
      cmd("v-prev", "View: Preview only", Eye, () => setMode("preview"), "Alt 3"),
      cmd(
        "sidebar",
        "Toggle sidebar",
        PanelLeft,
        () => setSidebarOpen(!sidebarRef.current),
        `${MOD} \\`
      ),
      cmd(
        "focus",
        "Toggle focus mode",
        Maximize2,
        () => setFocus((f) => !f),
        "Alt Z"
      ),
      cmd("theme", `Switch theme (now ${theme})`, Sun, () =>
        setTheme(themes[theme])
      ),
      cmd("settings", "Open settings", SettingsIcon, () =>
        setSettingsOpen(true)
      ),
      cmd("exportall", "Export library (all notes)", Download, () =>
        void exportAll()
      ),
      cmd("importall", "Import library…", Upload, () =>
        libInput.current?.click()
      ),
    ]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paletteOpen, notes, theme])

  const editorOptions = React.useMemo<CodeMirrorEditorOptions>(
    () => ({
      fontSize: settings.fontSize,
      lineHeight: Math.round(settings.fontSize * 1.75),
      wordWrap: settings.wordWrap,
      lineNumbers: settings.lineNumbers,
    }),
    [settings.fontSize, settings.wordWrap, settings.lineNumbers]
  )

  if (!ready) {
    return (
      <div className="flex h-full items-center justify-center">
        <Spinner className="size-5 text-muted-foreground" />
      </div>
    )
  }

  const editorPane = (
    <div className="h-full">
      <MarkdownEditor
        key={activeId}
        modelPath={`note-${activeId}.md`}
        height="100%"
        className="[&>div]:rounded-none [&>div]:border-0 [&>div]:bg-background [&>div]:shadow-none"
        value={value}
        onChange={handleChange}
        editorOptions={editorOptions}
        onEditorReady={handleEditorReady}
        placeholder="Start writing… Markdown, math ($x^2$), ```mermaid diagrams and more."
      />
    </div>
  )

  const previewPane = (
    <div className="h-full bg-card">
      <MarkdownPreview
        content={previewContent}
        images={images}
        font={settings.previewFont}
        scrollRef={previewRef}
        onScroll={syncEditorToPreview}
        onToggleTask={toggleTask}
        proseClassName="px-8 pt-10 pb-40"
        emptyMessage="Your preview will appear here."
      />
    </div>
  )

  const nextTheme =
    theme === "system" ? "light" : theme === "light" ? "dark" : "system"

  return (
    <TooltipProvider>
      <div className="flex h-full print:hidden">
        {sidebarOpen && !focus && (
          <Sidebar
            notes={notes}
            activeId={activeId}
            activeContent={value.content}
            onSelect={(id) => void selectNote(id)}
            onNew={newNote}
            onPin={togglePin}
            onDelete={(id) => void removeNote(id)}
            onJump={jumpTo}
          />
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          {!focus && (
            <AppHeader
              title={title}
              saveState={saveState}
              mode={mode}
              onModeChange={setMode}
              sidebarOpen={sidebarOpen}
              onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
              onOpenPalette={() => setPaletteOpen(true)}
              onSaveMd={() => void exportNote()}
              onSavePdf={() => void printNote()}
              onEnterFocus={() => setFocus(true)}
              theme={theme}
              onCycleTheme={() => setTheme(nextTheme)}
              onOpenSettings={() => setSettingsOpen(true)}
              modKey={MOD}
            />
          )}

          <main className="relative min-h-0 flex-1">
            {mode === "edit" && editorPane}
            {mode === "preview" && previewPane}
            {mode === "split" && (
              <SplitView
                firstPane={editorPane}
                secondPane={previewPane}
                withHandle
                defaultSize={50}
                minSize={25}
                maxSize={75}
              />
            )}
            {focus && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setFocus(false)}
                className="absolute top-4 right-5 z-10 h-7 gap-1.5 bg-card/90 text-xs opacity-0 backdrop-blur transition-opacity hover:opacity-100 focus-visible:opacity-100"
              >
                Exit focus <Kbd>Esc</Kbd>
              </Button>
            )}
          </main>
        </div>

        <CommandPalette
          open={paletteOpen}
          onOpenChange={setPaletteOpen}
          items={paletteItems}
        />
        <SettingsDialog
          open={settingsOpen}
          onOpenChange={setSettingsOpen}
          onExportLibrary={() => void exportAll()}
          onImportLibrary={() => libInput.current?.click()}
        />

        <input
          ref={mdInput}
          type="file"
          multiple
          accept=".md,.markdown,.txt,text/markdown,text/plain"
          className="hidden"
          onChange={(e) => {
            const fs = Array.from(e.target.files ?? [])
            if (fs.length) void importFiles(fs.map((file) => ({ file })))
            e.target.value = ""
          }}
        />
        <input
          ref={libInput}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void importLibrary(f)
            e.target.value = ""
          }}
        />
      </div>

      {printing && (
        <div
          ref={printRootRef}
          className="pointer-events-none fixed inset-0 -z-50 overflow-hidden opacity-0 print:static print:z-auto print:overflow-visible print:opacity-100"
        >
          <MarkdownPreview
            content={value.content}
            images={images}
            font={settings.previewFont}
            typesetClassName="typeset-docs max-w-none"
            className="h-auto overflow-visible"
          />
        </div>
      )}
    </TooltipProvider>
  )
}
