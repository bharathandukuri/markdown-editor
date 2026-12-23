import * as React from "react"
import { useId, useRef, useState, useCallback, useMemo, useEffect } from "react"
import type { EditorView, KeyBinding } from "@codemirror/view"
import { UploadCloud } from "lucide-react"
import {
  ImageEditorDialog,
  type ImageEditorResult,
} from "@/components/image-editor"
import { Label } from "@/components/ui/label"
import { Spinner } from "@/components/ui/spinner"
import { toast } from "sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import {
  CodeMirrorEditor,
  type CodeMirrorEditorRef,
} from "../codemirror-editor"
import { LinkDialog } from "./dialogs/link-dialog"
import { SessionImagesDialog } from "./dialogs/session-images-dialog"
import { TOOLBAR_ACTIONS, type ToolbarActionDef } from "./markdown-config"
import { MarkdownStatusBar } from "./markdown-status-bar"
import { MarkdownToolbar } from "./markdown-toolbar"
import type {
  MarkdownEditorProps,
  MarkdownEditorStats,
  MarkdownEditorValue,
  UploadedImage,
} from "./types"
import {
  assetUrl,
  fileToUploadedImage,
  syncImageReferences,
} from "./utils/image-tracker"
import {
  handleMarkdownListEnter,
  handleMarkdownListTab,
} from "./utils/list-continuation"

function toCodeMirrorKey(shortcut: string): string {
  const parts = shortcut.split("+").map((p) => p.trim())
  const key = parts.pop() ?? ""
  const normalizedKey = key.length === 1 ? key.toLowerCase() : key
  return [...parts, normalizedKey].join("-")
}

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
      if (isProgrammaticEditRef.current) return
      updateState((prev) => ({ ...prev, content: newContent }))
    },
    [updateState]
  )

  const handleExecuteAction = useCallback((action: ToolbarActionDef) => {
    const editor = editorRef.current
    if (!editor) return

    if (action.id === "undo") {
      editor.undo()
      return
    }
    if (action.id === "redo") {
      editor.redo()
      return
    }

    if (action.type === "heading" && action.level) {
      const hashes = "#".repeat(action.level) + " "
      editor.replaceCurrentLine((line) => {
        if (line.startsWith(hashes)) return line.slice(hashes.length)
        const cleanLine = line.replace(/^#{1,6}\s*/, "")
        return `${hashes}${cleanLine || action.fallback || ""}`
      })
      return
    }

    if (action.id === "hr") {
      editor.insertText("\n---\n")
      return
    }

    if (action.id === "table") {
      editor.insertText(action.prefix || "")
      return
    }

    if (action.prefix || action.suffix) {
      editor.wrapSelection(
        action.prefix || "",
        action.suffix || "",
        action.fallback
      )
    }
  }, [])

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
      { key: "Enter", run: (view) => handleMarkdownListEnter(view) },
      { key: "Tab", run: (view) => handleMarkdownListTab(view, false) },
      { key: "Shift-Tab", run: (view) => handleMarkdownListTab(view, true) },
      ...TOOLBAR_ACTIONS.filter((a) => Boolean(a.shortcut)).map((action) => ({
        key: toCodeMirrorKey(action.shortcut!),
        preventDefault: true,
        run: () => {
          handleExecuteAction(action)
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
  }, [handleExecuteAction, handleOpenLinkDialog, handleOpenImageDialog, onSave])

  const handleEditorReady = useCallback(
    (view: EditorView) => {
      onEditorReady?.(view)
    },
    [onEditorReady]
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
    [updateState]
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
      updateState((prev) => ({
        ...prev,
        uploadedImages: prev.uploadedImages.filter(
          (img) => img.fileId !== fileId
        ),
      }))
    },
    [updateState]
  )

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
            toolbar={toolbar}
            showSessionImages={showSessionImages}
            onExecuteAction={handleExecuteAction}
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
          isOpen={isLinkDialogOpen}
          onClose={() => setIsLinkDialogOpen(false)}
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
          onApply={handleImageApply}
        />

        <SessionImagesDialog
          isOpen={isSessionImagesDialogOpen}
          onClose={() => setIsSessionImagesDialogOpen(false)}
          content={content}
          images={uploadedImages}
          onInsertImage={(imgMd) => handleInsertText(`\n${imgMd}\n`)}
          onDeleteImage={handleDeleteSessionImage}
        />
      </div>
    </TooltipProvider>
  )
}
