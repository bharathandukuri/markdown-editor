import * as React from "react"
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react"
import { redoDepth, undoDepth } from "@codemirror/commands"
import type { EditorView, KeyBinding } from "@codemirror/view"
import { UploadCloud } from "lucide-react"
import { toast } from "sonner"
import {
  CodeMirrorEditor,
  type CodeMirrorEditorOptions,
  type CodeMirrorEditorRef,
} from "@/components/codemirror-editor"
import {
  ImageEditorDialog,
  type ImageEditorProps,
  type ImageEditorResult,
} from "@/components/image-editor"
import {
  LinkDialog,
  MarkdownStatusBar,
  MarkdownToolbar,
  SessionImagesDialog,
  TOOLBAR_ACTIONS,
  assetUrl,
  computeListEnter,
  computeListTab,
  executeToolbarAction,
  fileToUploadedImage,
  syncImageReferences,
  type MarkdownEditorAdapter,
  type MarkdownEditorStats,
  type TextEditResult,
  type ToolbarConfig,
  type UploadedImage,
} from "@/components/markdown-toolbar"
import { Label } from "@/components/ui/label"
import { Spinner } from "@/components/ui/spinner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

export interface MarkdownEditorValue {
  content: string
  uploadedImages: UploadedImage[]
}

export type MarkdownViewMode = "edit" | "split" | "preview"

export interface MarkdownEditorProps {
  /** Markdown state with content and tracked images, or plain string */
  value?: MarkdownEditorValue | string
  /** Initial value if uncontrolled */
  defaultValue?: MarkdownEditorValue | string
  /** Callback fired whenever content or images change */
  onChange?: (value: MarkdownEditorValue) => void
  /** Simplified callback if parent only cares about content string */
  onContentChange?: (content: string) => void
  /** Callback fired on editor blur */
  onBlur?: () => void
  /** Optional form label */
  label?: string
  /** Optional description or helper text */
  description?: string
  /** Required field indicator */
  required?: boolean
  /** Custom action slot next to label */
  labelAction?: React.ReactNode
  /** Custom validator error node or string */
  validator?: React.ReactNode
  /** Placeholder when editor is empty */
  placeholder?: string
  /** HTML input id */
  id?: string
  /** Total height of the editor container */
  height?: string | number
  /** Min height of the editor area */
  minHeight?: string | number
  /** Additional container classes */
  className?: string
  /** Additional classes for the toolbar */
  toolbarClassName?: string
  /** Additional classes for the CodeMirror surface wrapper */
  editorClassName?: string
  /** Additional classes for the footer status bar */
  footerClassName?: string
  /** Disables editing */
  readOnly?: boolean
  /** Shows loading spinner overlay */
  isLoading?: boolean
  /** Toolbar preset or custom item array */
  toolbar?: boolean | ToolbarConfig
  /** Custom trailing actions rendered on the right side of the toolbar */
  extraToolbarActions?: React.ReactNode
  /** Show the footer stats bar. Defaults to true */
  showFooter?: boolean
  /** Custom footer renderer */
  renderFooter?: (stats: MarkdownEditorStats) => React.ReactNode
  /** Show editor line numbers. Defaults to true (overridden by editorOptions.lineNumbers) */
  showLineNumbers?: boolean
  /** Whether to show the session images button in toolbar and footer. Defaults to true */
  showSessionImages?: boolean
  /** Enable drag-and-drop image embedding. Defaults to true */
  allowImageDrop?: boolean
  /** Enable clipboard image paste. Defaults to true */
  allowImagePaste?: boolean
  /** Custom image upload/storage handler (defaults to offline data-URI embedding) */
  onImageUpload?: (file: File) => Promise<UploadedImage>
  /** Customization props passed through to the built-in ImageEditorDialog */
  imageEditorProps?: Partial<Omit<ImageEditorProps, "onApply" | "onCancel">>
  /** Unique editor path; keeps undo history when the editor is re-mounted */
  modelPath?: string
  /** Extra CodeMirror options (font size, word wrap, line numbers...) */
  editorOptions?: CodeMirrorEditorOptions
  /** Called with the CodeMirror EditorView instance once mounted */
  onEditorReady?: (view: EditorView) => void
  /** Optional save handler triggered by Mod+S shortcut */
  onSave?: (value: MarkdownEditorValue) => void | Promise<void>
}

function toCodeMirrorKey(shortcut: string): string {
  const parts = shortcut.split("+").map((p) => p.trim())
  const key = parts.pop() ?? ""
  const normalizedKey = key.length === 1 ? key.toLowerCase() : key
  return [...parts, normalizedKey].join("-")
}

function applyTextEditToView(view: EditorView, edit: TextEditResult) {
  const doc = view.state.doc.toString()
  let prefix = 0
  const minLen = Math.min(doc.length, edit.value.length)
  while (prefix < minLen && doc[prefix] === edit.value[prefix]) {
    prefix++
  }
  let suffix = 0
  while (
    suffix < minLen - prefix &&
    doc[doc.length - 1 - suffix] === edit.value[edit.value.length - 1 - suffix]
  ) {
    suffix++
  }

  view.dispatch({
    changes: {
      from: prefix,
      to: doc.length - suffix,
      insert: edit.value.slice(prefix, edit.value.length - suffix),
    },
    selection: { anchor: edit.selectionStart, head: edit.selectionEnd },
    scrollIntoView: true,
  })
}

/**
 * CodeMirror-backed Markdown editor composing `@bharath-ui/markdown-toolbar`
 * and `@bharath-ui/image-editor` with drag-drop/paste image embedding.
 */
export function MarkdownEditor({
  value,
  defaultValue,
  onChange,
  onContentChange,
  onBlur,
  onSave,
  label,
  description,
  required,
  labelAction,
  validator,
  placeholder = "Write your markdown content here...",
  id,
  height = 420,
  minHeight = 260,
  className,
  toolbarClassName,
  editorClassName,
  footerClassName,
  readOnly = false,
  isLoading = false,
  toolbar = "all",
  extraToolbarActions,
  showFooter = true,
  renderFooter,
  showLineNumbers = true,
  showSessionImages = true,
  allowImageDrop = true,
  allowImagePaste = true,
  onImageUpload,
  imageEditorProps,
  modelPath,
  editorOptions,
  onEditorReady,
}: MarkdownEditorProps) {
  const generatedId = useId()
  const editorId = id ?? generatedId
  const editorRef = useRef<CodeMirrorEditorRef | null>(null)

  const [internalState, setInternalState] = useState<MarkdownEditorValue>(
    () => {
      if (value !== undefined) {
        return typeof value === "string"
          ? { content: value, uploadedImages: [] }
          : value
      }
      if (defaultValue !== undefined) {
        return typeof defaultValue === "string"
          ? { content: defaultValue, uploadedImages: [] }
          : defaultValue
      }
      return { content: "", uploadedImages: [] }
    }
  )

  const isControlled = value !== undefined
  const currentState: MarkdownEditorValue = useMemo(() => {
    if (!isControlled) return internalState
    if (typeof value === "string") {
      return { content: value, uploadedImages: internalState.uploadedImages }
    }
    return value
  }, [isControlled, value, internalState])

  const latestStateRef = useRef<MarkdownEditorValue>(currentState)
  useEffect(() => {
    latestStateRef.current = currentState
  }, [currentState])

  const isProgrammaticEditRef = useRef(false)
  const content = currentState.content
  const uploadedImages = currentState.uploadedImages

  const [isLinkDialogOpen, setIsLinkDialogOpen] = useState(false)
  const [isImageUploadDialogOpen, setIsImageUploadDialogOpen] = useState(false)
  const [editingImageFile, setEditingImageFile] = useState<File | null>(null)
  const [isSessionImagesDialogOpen, setIsSessionImagesDialogOpen] =
    useState(false)
  const [selectedTextForLink, setSelectedTextForLink] = useState("")
  const [isUploadingDrop, setIsUploadingDrop] = useState(false)
  const [historyDepth, setHistoryDepth] = useState({
    canUndo: false,
    canRedo: false,
  })

  const syncHistoryDepth = useCallback((view?: EditorView | null) => {
    const v = view ?? editorRef.current?.getView()
    if (!v) return
    const nextUndo = undoDepth(v.state) > 0
    const nextRedo = redoDepth(v.state) > 0
    setHistoryDepth((prev) =>
      prev.canUndo === nextUndo && prev.canRedo === nextRedo
        ? prev
        : { canUndo: nextUndo, canRedo: nextRedo }
    )
  }, [])

  const updateState = useCallback(
    (updater: (prev: MarkdownEditorValue) => MarkdownEditorValue) => {
      const prevState = latestStateRef.current
      const nextState = updater(prevState)
      latestStateRef.current = nextState
      setInternalState(nextState)
      onChange?.(nextState)
      if (nextState.content !== prevState.content) {
        onContentChange?.(nextState.content)
      }
    },
    [onChange, onContentChange]
  )

  const handleContentChange = useCallback(
    (newContent: string) => {
      syncHistoryDepth()
      if (isProgrammaticEditRef.current) return
      updateState((prev) => ({ ...prev, content: newContent }))
    },
    [syncHistoryDepth, updateState]
  )

  const adapter = useMemo<MarkdownEditorAdapter>(
    () => ({
      getValue: () => editorRef.current?.getValue() ?? "",
      getSelectedText: () => editorRef.current?.getSelectedText() ?? "",
      insertText: (text) => editorRef.current?.insertText(text),
      wrapSelection: (before, after, defaultText) =>
        editorRef.current?.wrapSelection(before, after, defaultText),
      replaceCurrentLine: (updater) =>
        editorRef.current?.replaceCurrentLine(updater),
      undo: () => {
        editorRef.current?.undo()
        syncHistoryDepth()
      },
      redo: () => {
        editorRef.current?.redo()
        syncHistoryDepth()
      },
      focus: () => editorRef.current?.focus(),
      canUndo: historyDepth.canUndo,
      canRedo: historyDepth.canRedo,
    }),
    [historyDepth.canRedo, historyDepth.canUndo, syncHistoryDepth]
  )

  const adapterRef = useRef(adapter)
  adapterRef.current = adapter

  const handleOpenLinkDialog = useCallback(() => {
    setSelectedTextForLink(editorRef.current?.getSelectedText() ?? "")
    setIsLinkDialogOpen(true)
  }, [])

  const handleOpenImageDialog = useCallback(() => {
    setIsImageUploadDialogOpen(true)
  }, [])

  // Keyboard shortcuts live inside CodeMirror's keymap so they only fire
  // while the editor itself has focus.
  const editorKeybindings = useMemo<KeyBinding[]>(() => {
    const bindings: KeyBinding[] = [
      {
        key: "Enter",
        run: (view) => {
          const { from, to } = view.state.selection.main
          const edit = computeListEnter(view.state.doc.toString(), from, to)
          if (!edit) return false
          applyTextEditToView(view, edit)
          return true
        },
      },
      {
        key: "Tab",
        run: (view) => {
          const edit = computeListTab(
            view.state.doc.toString(),
            view.state.selection.main.head,
            false
          )
          if (!edit) return false
          applyTextEditToView(view, edit)
          return true
        },
      },
      {
        key: "Shift-Tab",
        run: (view) => {
          const edit = computeListTab(
            view.state.doc.toString(),
            view.state.selection.main.head,
            true
          )
          if (!edit) return false
          applyTextEditToView(view, edit)
          return true
        },
      },
      ...TOOLBAR_ACTIONS.filter((a) => Boolean(a.shortcut)).map((action) => ({
        key: toCodeMirrorKey(action.shortcut!),
        preventDefault: true,
        run: () => {
          executeToolbarAction(adapterRef.current, action)
          return true
        },
      })),
      {
        key: "Mod-k",
        preventDefault: true,
        run: () => {
          handleOpenLinkDialog()
          return true
        },
      },
      {
        key: "Mod-Alt-i",
        preventDefault: true,
        run: () => {
          handleOpenImageDialog()
          return true
        },
      },
    ]

    if (onSave) {
      bindings.push({
        key: "Mod-s",
        preventDefault: true,
        run: () => {
          void onSave(latestStateRef.current)
          return true
        },
      })
    }

    return bindings
  }, [handleOpenLinkDialog, handleOpenImageDialog, onSave])

  const handleEditorReady = useCallback(
    (view: EditorView) => {
      syncHistoryDepth(view)
      onEditorReady?.(view)
    },
    [onEditorReady, syncHistoryDepth]
  )

  const handleInsertText = useCallback(
    (textToInsert: string, newImage?: UploadedImage) => {
      const editor = editorRef.current
      if (editor) {
        isProgrammaticEditRef.current = true
        editor.insertText(textToInsert)
        const latestContent = editor.getValue()
        updateState((prev) => ({
          ...prev,
          content: latestContent,
          uploadedImages: newImage
            ? [
                ...prev.uploadedImages.filter(
                  (img) => img.fileId !== newImage.fileId
                ),
                newImage,
              ]
            : prev.uploadedImages,
        }))
        isProgrammaticEditRef.current = false
        syncHistoryDepth()
      } else {
        updateState((prev) => ({
          ...prev,
          content: prev.content
            ? `${prev.content}\n${textToInsert}`
            : textToInsert,
          uploadedImages: newImage
            ? [
                ...prev.uploadedImages.filter(
                  (img) => img.fileId !== newImage.fileId
                ),
                newImage,
              ]
            : prev.uploadedImages,
        }))
      }
    },
    [syncHistoryDepth, updateState]
  )

  const uploadImage = useCallback(
    async (file: File) =>
      onImageUpload ? onImageUpload(file) : fileToUploadedImage(file),
    [onImageUpload]
  )

  const handleUploadImageFile = useCallback(
    async (file: File) => {
      if (!file.type.startsWith("image/")) {
        toast.error("Invalid File", {
          description:
            "Only image files (PNG, JPG, WebP, GIF, SVG) are supported.",
        })
        return
      }

      setIsUploadingDrop(true)
      try {
        const newImage = await uploadImage(file)
        const url = onImageUpload ? newImage.url : assetUrl(newImage.fileId)
        const alt = newImage.originalFileName.replace(/\.[^/.]+$/, "")
        handleInsertText(`\n![${alt}](${url})\n`, newImage)

        toast.success("Image Added", {
          description: `${newImage.originalFileName} embedded in the document.`,
        })
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : "Failed to add image."
        toast.error("Could Not Add Image", { description: message })
      } finally {
        setIsUploadingDrop(false)
      }
    },
    [handleInsertText, onImageUpload, uploadImage]
  )

  const handleDragOver = (e: React.DragEvent) => {
    if (!allowImageDrop || readOnly || isImageUploadDialogOpen) return
    if (e.dataTransfer.types.includes("Files")) e.preventDefault()
  }

  const handleDrop = async (e: React.DragEvent) => {
    if (!allowImageDrop || readOnly || isImageUploadDialogOpen) return
    if (e.dataTransfer.files?.length) {
      const imageFiles = Array.from(e.dataTransfer.files).filter((f) =>
        f.type.startsWith("image/")
      )
      if (imageFiles.length === 0) return
      e.preventDefault()
      for (const imgFile of imageFiles) {
        await handleUploadImageFile(imgFile)
      }
    }
  }

  const handlePaste = async (e: React.ClipboardEvent) => {
    if (!allowImagePaste || readOnly || isImageUploadDialogOpen) return
    const items = e.clipboardData?.items
    if (!items) return
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith("image/")) {
        const file = items[i].getAsFile()
        if (file) {
          e.preventDefault()
          await handleUploadImageFile(file)
          break
        }
      }
    }
  }

  const handleImageApply = useCallback(
    async (result: ImageEditorResult) => {
      const tracked = await uploadImage(result.file)
      const url = onImageUpload ? tracked.url : assetUrl(tracked.fileId)
      const markdown = `\n![${result.alt}](${url})\n`
      handleInsertText(markdown, tracked)
      toast.success("Image Added", {
        description: `${tracked.originalFileName} embedded in the document.`,
      })
    },
    [handleInsertText, onImageUpload, uploadImage]
  )

  const handleDeleteSessionImage = useCallback(
    (fileId: string) => {
      const removed = latestStateRef.current.uploadedImages.find(
        (img) => img.fileId === fileId
      )
      updateState((prev) => ({
        ...prev,
        uploadedImages: prev.uploadedImages.filter(
          (img) => img.fileId !== fileId
        ),
      }))
      if (removed) {
        toast.success("Image Removed", {
          description: `${removed.originalFileName} was removed from the document.`,
        })
      }
    },
    [updateState]
  )

  const handlePurgeUnusedImages = useCallback(async () => {
    const { referencedImages, unusedCount } = syncImageReferences(
      latestStateRef.current.content,
      latestStateRef.current.uploadedImages
    )
    if (unusedCount === 0) return
    updateState((prev) => ({
      ...prev,
      uploadedImages: referencedImages,
    }))
    toast.success("Unused Images Removed", {
      description: `Removed ${unusedCount} unused image(s).`,
    })
  }, [updateState])

  const stats = useMemo<MarkdownEditorStats>(() => {
    const chars = content.length
    const words = content.trim() ? content.trim().split(/\s+/).length : 0
    const lines = content ? content.split("\n").length : 0
    const { referencedCount, unusedCount } = syncImageReferences(
      content,
      uploadedImages
    )
    return {
      chars,
      words,
      lines,
      referencedCount,
      unusedCount,
      totalImages: uploadedImages.length,
    }
  }, [content, uploadedImages])

  const resolvedOptions = useMemo(
    () => ({
      lineNumbers: showLineNumbers,
      ...editorOptions,
    }),
    [showLineNumbers, editorOptions]
  )

  const effectiveHeight = typeof height === "number" ? `${height}px` : height
  const effectiveMinHeight =
    typeof minHeight === "number" ? `${minHeight}px` : minHeight

  return (
    <TooltipProvider>
      <div
        id={editorId}
        data-slot="markdown-editor"
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        onPaste={handlePaste}
        style={{
          height: height === "100%" ? "100%" : effectiveHeight,
          maxHeight: height === "100%" ? "100%" : effectiveHeight,
          minHeight: height === "100%" ? "100%" : effectiveMinHeight,
        }}
        className={cn(
          "group flex w-full min-h-0 flex-col overflow-hidden text-foreground",
          height === "100%" && "h-full flex-1 max-h-full",
          className
        )}
      >
        {(label || description || labelAction) && (
          <div className="flex shrink-0 items-center justify-between pb-1.5">
            <div className="space-y-0.5">
              {label && (
                <Label
                  htmlFor={editorId}
                  className="flex items-center gap-1 text-xs font-semibold text-foreground"
                >
                  {label}
                  {required && <span className="text-destructive">*</span>}
                </Label>
              )}
              {description && (
                <p className="text-[11px] text-muted-foreground">
                  {description}
                </p>
              )}
            </div>
            {labelAction && <div>{labelAction}</div>}
          </div>
        )}

        <div
          className={cn(
            "relative flex flex-col overflow-hidden rounded-lg border border-border bg-card shadow-xs transition-colors focus-within:border-primary/60",
            height === "100%" && "h-full min-h-0 flex-1 max-h-full"
          )}
        >
          <MarkdownToolbar
            adapter={adapter}
            toolbar={toolbar}
            showSessionImages={showSessionImages}
            onOpenLinkDialog={handleOpenLinkDialog}
            onOpenImageDialog={handleOpenImageDialog}
            onOpenSessionImagesDialog={() => setIsSessionImagesDialogOpen(true)}
            sessionImageCount={uploadedImages.length}
            disabled={readOnly || isLoading}
            className={toolbarClassName}
            extraActions={extraToolbarActions}
          />

          <div
            style={{
              height: height === "100%" ? "100%" : effectiveHeight,
              minHeight: height === "100%" ? "100%" : effectiveMinHeight,
              maxHeight: height === "100%" ? "100%" : effectiveHeight,
            }}
            className={cn(
              "relative min-h-0 w-full flex-1 overflow-hidden",
              editorClassName
            )}
          >
            <CodeMirrorEditor
              ref={editorRef}
              path={modelPath}
              value={content}
              onChange={handleContentChange}
              onBlur={onBlur}
              readOnly={readOnly}
              placeholder={placeholder}
              height="100%"
              keybindings={editorKeybindings}
              onReady={handleEditorReady}
              options={resolvedOptions}
            />

            {isUploadingDrop && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-background/80 backdrop-blur-xs">
                <Spinner className="h-6 w-6 text-primary" />
                <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <UploadCloud className="h-4 w-4 animate-bounce text-primary" />
                  Adding image...
                </span>
              </div>
            )}

            {isLoading && (
              <div className="absolute inset-0 z-20 flex items-center justify-center bg-background/60 backdrop-blur-xs">
                <Spinner className="h-6 w-6 text-primary" />
              </div>
            )}
          </div>

          {showFooter &&
            (renderFooter ? (
              renderFooter(stats)
            ) : (
              <MarkdownStatusBar
                stats={stats}
                showSessionImages={showSessionImages}
                onOpenSessionImages={() => setIsSessionImagesDialogOpen(true)}
                className={footerClassName}
              />
            ))}
        </div>

        {validator && <div className="pt-1">{validator}</div>}

        <LinkDialog
          open={isLinkDialogOpen}
          onOpenChange={setIsLinkDialogOpen}
          onSubmit={(linkMarkdown) => handleInsertText(linkMarkdown)}
          initialText={selectedTextForLink}
        />

        <ImageEditorDialog
          {...imageEditorProps}
          open={isImageUploadDialogOpen}
          initialFile={editingImageFile}
          onOpenChange={(open) => {
            setIsImageUploadDialogOpen(open)
            if (!open) setEditingImageFile(null)
          }}
          onStatus={(event) => {
            imageEditorProps?.onStatus?.(event)
            if (event.type === "pasted") {
              toast.success("Image Pasted", { description: event.message })
            }
          }}
          onApply={handleImageApply}
        />

        <SessionImagesDialog
          open={isSessionImagesDialogOpen}
          onOpenChange={setIsSessionImagesDialogOpen}
          content={content}
          images={uploadedImages}
          onInsertImage={(imgMd) => {
            handleInsertText(`\n${imgMd}\n`)
            toast.success("Image Inserted", {
              description: "Inserted image reference into editor.",
            })
          }}
          onDeleteImage={handleDeleteSessionImage}
          onPurgeUnused={handlePurgeUnusedImages}
          onError={(err) => {
            toast.error("Image Cleanup Failed", { description: err.message })
          }}
        />
      </div>
    </TooltipProvider>
  )
}
