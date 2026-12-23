import * as React from "react"
import {
  Crop as CropIcon,
  FlipHorizontal,
  FlipVertical,
  Image as ImageIcon,
  Maximize2,
  RefreshCw,
  RotateCw,
  Upload,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Spinner } from "@/components/ui/spinner"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import {
  blobToDataUrl,
  calculatePresetBox,
  cropImageToBlob,
  extensionForMime,
  flipImageOnCanvas,
  outputTypeFor,
  rotateImageOnCanvas,
} from "./canvas-utils"
import { ImageCropCanvas } from "./image-crop-canvas"
import type {
  AspectPreset,
  CropBox,
  CustomAspectRatio,
  ImageEditorProps,
} from "./types"

const DEFAULT_PRESETS: AspectPreset[] = ["free", "1:1", "4:3", "16:9", "custom"]

const PRESET_LABEL: Record<AspectPreset, string> = {
  free: "Free",
  "1:1": "1:1",
  "4:3": "4:3",
  "16:9": "16:9",
  custom: "Custom",
}

const fileKeyMap = new WeakMap<File, number>()
let nextFileId = 1

function getFileKey(file: File | null | undefined): string {
  if (!file) return ""
  let id = fileKeyMap.get(file)
  if (!id) {
    id = nextFileId++
    fileKeyMap.set(file, id)
  }
  return `file:${id}`
}

export function ImageEditor(props: ImageEditorProps) {
  const sourceKey = `${getFileKey(props.initialFile)}|${props.initialSrc ?? ""}`
  return <ImageEditorContent key={sourceKey} {...props} />
}

function ImageEditorContent({
  initialFile,
  initialSrc = null,
  initialAlt = "",
  aspectPresets = DEFAULT_PRESETS,
  defaultAspect = "free",
  defaultCustomRatio = { width: 3, height: 2 },
  outputMime = "auto",
  outputQuality = 0.92,
  maxFileSizeBytes = 10 * 1024 * 1024,
  allowAltText = true,
  allowTransform = true,
  allowPaste = true,
  allowDrop = true,
  showHeader = false,
  showDimensions = true,
  submitLabel = "Apply & Insert Image",
  cancelLabel = "Cancel",
  isSubmitting: externalSubmitting = false,
  onApply,
  onCancel,
  onError,
  onStatus,
  onImageChange,
  renderToolbarExtra,
  className,
  stageClassName,
}: ImageEditorProps) {
  const [originalSrc, setOriginalSrc] = React.useState<string | null>(() => {
    if (initialFile && initialFile.type.startsWith("image/")) {
      return URL.createObjectURL(initialFile)
    }
    return initialSrc ?? null
  })
  const [originalWidth, setOriginalWidth] = React.useState(0)
  const [originalHeight, setOriginalHeight] = React.useState(0)

  const [selectedFile, setSelectedFile] = React.useState<File | null>(() =>
    initialFile && initialFile.type.startsWith("image/") ? initialFile : null
  )
  const [imageSrc, setImageSrc] = React.useState<string | null>(originalSrc)
  const [imgWidth, setImgWidth] = React.useState(0)
  const [imgHeight, setImgHeight] = React.useState(0)
  const [isModified, setIsModified] = React.useState(false)
  const [isBusy, setIsBusy] = React.useState(false)
  const [isDragOver, setIsDragOver] = React.useState(false)
  const [inlineError, setInlineError] = React.useState<string | null>(null)

  const initialFileAlt =
    initialFile && initialFile.type.startsWith("image/")
      ? initialFile.name.replace(/\.[^/.]+$/, "")
      : ""

  const [altText, setAltText] = React.useState(
    () => initialAlt || initialFileAlt
  )
  const lastAutoAltRef = React.useRef(initialAlt ? "" : initialFileAlt)

  const [cropBox, setCropBox] = React.useState<CropBox>({
    x: 0,
    y: 0,
    w: 100,
    h: 100,
  })
  const [cropAspectPreset, setCropAspectPreset] =
    React.useState<AspectPreset>(defaultAspect)
  const [customRatio, setCustomRatio] =
    React.useState<CustomAspectRatio>(defaultCustomRatio)
  const [customWidthDraft, setCustomWidthDraft] = React.useState(() =>
    String(defaultCustomRatio.width)
  )
  const [customHeightDraft, setCustomHeightDraft] = React.useState(() =>
    String(defaultCustomRatio.height)
  )

  const fileInputRef = React.useRef<HTMLInputElement>(null)
  const createdBlobUrlsRef = React.useRef<Set<string>>(new Set())

  const reportError = React.useCallback(
    (message: string) => {
      setInlineError(message)
      onError?.(new Error(message))
    },
    [onError]
  )

  React.useEffect(() => {
    if (!imageSrc) {
      onImageChange?.(null)
      return
    }
    let cancelled = false
    const img = new Image()
    if (imageSrc.startsWith("http://") || imageSrc.startsWith("https://")) {
      img.crossOrigin = "anonymous"
    }
    img.onload = () => {
      if (cancelled) return
      setInlineError(null)
      setImgWidth(img.naturalWidth)
      setImgHeight(img.naturalHeight)
      onImageChange?.({ width: img.naturalWidth, height: img.naturalHeight })
      if (originalWidth === 0) {
        setOriginalWidth(img.naturalWidth)
        setOriginalHeight(img.naturalHeight)
        setCropBox(
          calculatePresetBox(
            cropAspectPreset,
            img.naturalWidth,
            img.naturalHeight,
            customRatio
          )
        )
      }
    }
    img.onerror = () => {
      if (cancelled) return
      reportError("Could not load the selected image.")
    }
    img.src = imageSrc
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imageSrc, originalWidth])

  React.useEffect(() => {
    const urls = createdBlobUrlsRef.current
    return () => {
      if (originalSrc && originalSrc.startsWith("blob:")) {
        URL.revokeObjectURL(originalSrc)
      }
      urls.forEach((u) => {
        if (u.startsWith("blob:")) URL.revokeObjectURL(u)
      })
      urls.clear()
    }
  }, [originalSrc])

  const handleFileSelect = React.useCallback(
    (file: File, source: "pick" | "paste" | "drop" = "pick") => {
      if (!file.type.startsWith("image/")) {
        reportError(
          "Please select an image file (PNG, JPEG, WebP, GIF, or SVG)."
        )
        return
      }
      if (file.size > maxFileSizeBytes) {
        reportError(
          `Image size must be less than ${Math.round(maxFileSizeBytes / (1024 * 1024))}MB.`
        )
        return
      }
      if (originalSrc && originalSrc.startsWith("blob:")) {
        URL.revokeObjectURL(originalSrc)
      }
      createdBlobUrlsRef.current.forEach((u) => {
        if (u.startsWith("blob:")) URL.revokeObjectURL(u)
      })
      createdBlobUrlsRef.current.clear()

      const url = URL.createObjectURL(file)
      setInlineError(null)
      setSelectedFile(file)
      setOriginalWidth(0)
      setOriginalHeight(0)
      setOriginalSrc(url)
      setImageSrc(url)
      setIsModified(false)
      setCropAspectPreset(defaultAspect)
      setCustomRatio(defaultCustomRatio)
      setCustomWidthDraft(String(defaultCustomRatio.width))
      setCustomHeightDraft(String(defaultCustomRatio.height))

      const derivedAlt = file.name.replace(/\.[^/.]+$/, "")
      if (!altText || altText === lastAutoAltRef.current) {
        setAltText(derivedAlt)
        lastAutoAltRef.current = derivedAlt
      }

      onStatus?.({
        type: source === "paste" ? "pasted" : "loaded",
        message:
          source === "paste"
            ? "Loaded image from clipboard."
            : `Loaded ${file.name}.`,
        file,
      })
    },
    [
      altText,
      defaultAspect,
      defaultCustomRatio,
      maxFileSizeBytes,
      onStatus,
      originalSrc,
      reportError,
    ]
  )

  React.useEffect(() => {
    if (!allowPaste) return
    const handlePaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null
      if (
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA") &&
        (target as HTMLInputElement).type !== "file"
      ) {
        return
      }

      const items = e.clipboardData?.items
      if (!items) return
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith("image/")) {
          const file = items[i].getAsFile()
          if (file) {
            e.preventDefault()
            handleFileSelect(file, "paste")
            return
          }
        }
      }
    }

    window.addEventListener("paste", handlePaste)
    return () => window.removeEventListener("paste", handlePaste)
  }, [allowPaste, handleFileSelect])

  const handleDragOver = (e: React.DragEvent) => {
    if (!allowDrop) return
    if (e.dataTransfer.types.includes("Files")) {
      e.preventDefault()
      setIsDragOver(true)
    }
  }

  const handleDragLeave = (e: React.DragEvent) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setIsDragOver(false)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    if (!allowDrop) return
    e.preventDefault()
    setIsDragOver(false)
    if (e.dataTransfer.files?.[0]) {
      handleFileSelect(e.dataTransfer.files[0], "drop")
    }
  }

  const handleRotate = async () => {
    if (!imageSrc) return
    try {
      const res = await rotateImageOnCanvas(imageSrc, 90)
      createdBlobUrlsRef.current.add(res.url)
      setImageSrc(res.url)
      setImgWidth(res.width)
      setImgHeight(res.height)
      setIsModified(true)

      if (cropAspectPreset === "free") {
        setCropBox((prev) => ({
          x: Math.max(0, Math.min(95, 100 - (prev.y + prev.h))),
          y: Math.max(0, Math.min(95, prev.x)),
          w: Math.max(5, Math.min(100, prev.h)),
          h: Math.max(5, Math.min(100, prev.w)),
        }))
      } else {
        setCropBox(
          calculatePresetBox(
            cropAspectPreset,
            res.width,
            res.height,
            customRatio
          )
        )
      }
    } catch {
      reportError("Could not rotate the image.")
    }
  }

  const handleFlip = async (horizontal: boolean) => {
    if (!imageSrc) return
    try {
      const res = await flipImageOnCanvas(imageSrc, horizontal, !horizontal)
      createdBlobUrlsRef.current.add(res.url)
      setImageSrc(res.url)
      setIsModified(true)
      setCropBox((prev) =>
        horizontal
          ? {
              ...prev,
              x: Math.max(0, Math.min(100 - prev.w, 100 - (prev.x + prev.w))),
            }
          : {
              ...prev,
              y: Math.max(0, Math.min(100 - prev.h, 100 - (prev.y + prev.h))),
            }
      )
    } catch {
      reportError(
        `Could not flip the image ${horizontal ? "horizontally" : "vertically"}.`
      )
    }
  }

  const handleResetAll = () => {
    if (!originalSrc) return
    setImageSrc(originalSrc)
    setImgWidth(originalWidth)
    setImgHeight(originalHeight)
    setCropAspectPreset(defaultAspect)
    setCustomRatio(defaultCustomRatio)
    setCustomWidthDraft(String(defaultCustomRatio.width))
    setCustomHeightDraft(String(defaultCustomRatio.height))
    setCropBox(
      calculatePresetBox(
        defaultAspect,
        originalWidth,
        originalHeight,
        defaultCustomRatio
      )
    )
    setIsModified(false)
    onStatus?.({ type: "reset", message: "Reset image edits." })
  }

  const handleSetCropPreset = (preset: AspectPreset) => {
    setCropAspectPreset(preset)
    setCropBox(calculatePresetBox(preset, imgWidth, imgHeight, customRatio))
  }

  const handleCustomRatioChange = (
    axis: "width" | "height",
    rawValue: string
  ) => {
    if (axis === "width") setCustomWidthDraft(rawValue)
    else setCustomHeightDraft(rawValue)

    const parsed = Number(rawValue)
    if (!Number.isFinite(parsed) || parsed <= 0) return

    const nextRatio: CustomAspectRatio = {
      ...customRatio,
      [axis]: parsed,
    }
    setCustomRatio(nextRatio)
    if (cropAspectPreset === "custom") {
      setCropBox(calculatePresetBox("custom", imgWidth, imgHeight, nextRatio))
    }
  }

  const handleCustomRatioBlur = (axis: "width" | "height") => {
    const raw = axis === "width" ? customWidthDraft : customHeightDraft
    const parsed = Number(raw)
    if (!Number.isFinite(parsed) || parsed <= 0) {
      if (axis === "width") setCustomWidthDraft(String(customRatio.width))
      else setCustomHeightDraft(String(customRatio.height))
    }
  }

  const handleResetCrop = () => {
    setCropAspectPreset("free")
    setCropBox({ x: 0, y: 0, w: 100, h: 100 })
  }

  const isCropActive =
    cropBox.x > 0.5 ||
    cropBox.y > 0.5 ||
    cropBox.w < 99.5 ||
    cropBox.h < 99.5
  const busy = isBusy || externalSubmitting

  const handleSubmit = async () => {
    if (!imageSrc) {
      reportError("Please select an image file first.")
      return
    }
    setIsBusy(true)
    setInlineError(null)
    try {
      let file: File
      let outWidth = imgWidth
      let outHeight = imgHeight
      const modified = isModified || isCropActive

      if (selectedFile && !modified) {
        file = selectedFile
      } else {
        const mime = outputTypeFor(selectedFile, outputMime)
        const base = selectedFile
          ? selectedFile.name.replace(/\.[^/.]+$/, "")
          : "edited-image"
        const cropped = await cropImageToBlob(
          imageSrc,
          cropBox,
          mime,
          outputQuality
        )
        outWidth = cropped.width
        outHeight = cropped.height
        file = new File([cropped.blob], base + extensionForMime(mime), {
          type: mime,
        })
      }

      const dataUrl = await blobToDataUrl(file)
      await onApply({
        file,
        dataUrl,
        width: outWidth,
        height: outHeight,
        alt: altText.trim() || "Illustration",
        wasModified: modified,
      })
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to apply image."
      reportError(msg)
    } finally {
      setIsBusy(false)
    }
  }

  if (!imageSrc) {
    return (
      <div
        data-slot="image-editor"
        className={cn("flex flex-col gap-3", className)}
      >
        {showHeader && (
          <div className="flex items-center gap-2 border-b border-border pb-3">
            <div className="flex size-7 items-center justify-center rounded-md bg-primary/10 text-primary">
              <Upload className="size-4" />
            </div>
            <span className="text-sm font-semibold text-foreground">
              Upload Image
            </span>
          </div>
        )}

        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onClick={() => fileInputRef.current?.click()}
          className={cn(
            "flex w-full cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors",
            isDragOver
              ? "border-primary bg-primary/5"
              : "border-border/80 bg-muted/20 hover:border-primary/50 hover:bg-muted/40"
          )}
        >
          <div className="mb-3 flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Upload className="size-6" />
          </div>
          <p className="text-sm font-semibold text-foreground">
            Click to browse{allowDrop ? ", drag & drop" : ""}
            {allowPaste ? ", or paste an image (Ctrl+V)" : ""}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            PNG, JPG, WebP, GIF, SVG up to{" "}
            {Math.round(maxFileSizeBytes / (1024 * 1024))}MB
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.[0]) handleFileSelect(e.target.files[0])
            }}
          />
        </div>

        {inlineError && (
          <p className="text-xs text-destructive" role="alert">
            {inlineError}
          </p>
        )}

        {onCancel && (
          <div className="flex justify-end pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onCancel}
              className="text-xs"
            >
              {cancelLabel}
            </Button>
          </div>
        )}
      </div>
    )
  }

  return (
    <TooltipProvider>
      <div
        data-slot="image-editor"
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        className={cn(
          "relative flex min-h-0 flex-1 flex-col overflow-hidden",
          className
        )}
      >
        {isDragOver && (
          <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center border-2 border-dashed border-primary bg-background/80 backdrop-blur-xs">
            <div className="flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground shadow-sm">
              <Upload className="size-4 text-primary" />
              Drop image to replace
            </div>
          </div>
        )}

        {showHeader && (
          <div className="flex h-11 shrink-0 items-center justify-between border-b border-border bg-card px-4">
            <div className="flex items-center gap-2">
              <div className="flex size-6 items-center justify-center rounded-md bg-primary/10 text-primary">
                <ImageIcon className="size-3.5" />
              </div>
              <span className="text-xs font-semibold text-foreground">
                Crop &amp; Edit Image
              </span>
              {showDimensions && imgWidth > 0 && (
                <Badge
                  variant="outline"
                  className="font-mono text-[10px] font-normal text-muted-foreground"
                >
                  {imgWidth} &times; {imgHeight}px
                </Badge>
              )}
            </div>
          </div>
        )}

        <div
          data-slot="image-editor-toolbar"
          className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border/80 bg-muted/40 px-3 py-1.5 text-xs select-none"
        >
          <div className="flex flex-wrap items-center gap-1">
            <span className="text-[11px] font-medium text-muted-foreground">
              Aspect:
            </span>
            {aspectPresets.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => handleSetCropPreset(preset)}
                className={cn(
                  "cursor-pointer rounded px-2 py-0.5 text-[11px] font-medium transition-colors",
                  cropAspectPreset === preset
                    ? "bg-primary font-semibold text-primary-foreground shadow-2xs"
                    : "border border-border/70 bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                {PRESET_LABEL[preset]}
              </button>
            ))}

            {cropAspectPreset === "custom" && (
              <div className="ml-1 flex items-center gap-1 rounded-md border border-border/70 bg-background px-1.5 py-0.5">
                <Input
                  type="number"
                  min={0.1}
                  step="any"
                  aria-label="Custom ratio width"
                  value={customWidthDraft}
                  onChange={(e) =>
                    handleCustomRatioChange("width", e.target.value)
                  }
                  onBlur={() => handleCustomRatioBlur("width")}
                  className="h-5 w-12 border-0 bg-transparent px-1 py-0 text-center font-mono text-[11px] focus-visible:ring-0"
                />
                <span className="text-[11px] text-muted-foreground">:</span>
                <Input
                  type="number"
                  min={0.1}
                  step="any"
                  aria-label="Custom ratio height"
                  value={customHeightDraft}
                  onChange={(e) =>
                    handleCustomRatioChange("height", e.target.value)
                  }
                  onBlur={() => handleCustomRatioBlur("height")}
                  className="h-5 w-12 border-0 bg-transparent px-1 py-0 text-center font-mono text-[11px] focus-visible:ring-0"
                />
              </div>
            )}

            {isCropActive && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleResetCrop}
                className="h-6 gap-1 px-1.5 text-[10px] text-muted-foreground hover:text-foreground"
              >
                <Maximize2 className="size-2.5" /> Full
              </Button>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {allowTransform && (
              <>
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleRotate}
                        className="h-7 gap-1 px-2 text-xs"
                      >
                        <RotateCw className="size-3.5" />
                        <span className="hidden sm:inline">Rotate</span>
                      </Button>
                    }
                  />
                  <TooltipContent side="bottom">
                    Rotate 90&deg; Clockwise
                  </TooltipContent>
                </Tooltip>

                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleFlip(true)}
                        className="h-7 gap-1 px-2 text-xs"
                      >
                        <FlipHorizontal className="size-3.5" />
                        <span className="hidden sm:inline">Flip H</span>
                      </Button>
                    }
                  />
                  <TooltipContent side="bottom">Flip Horizontally</TooltipContent>
                </Tooltip>

                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleFlip(false)}
                        className="h-7 gap-1 px-2 text-xs"
                      >
                        <FlipVertical className="size-3.5" />
                        <span className="hidden sm:inline">Flip V</span>
                      </Button>
                    }
                  />
                  <TooltipContent side="bottom">Flip Vertically</TooltipContent>
                </Tooltip>

                {isModified && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleResetAll}
                    className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
                  >
                    <RefreshCw className="size-3" />
                    <span>Reset</span>
                  </Button>
                )}
              </>
            )}
            {renderToolbarExtra}
          </div>
        </div>

        <ImageCropCanvas
          src={imageSrc}
          imgWidth={imgWidth}
          imgHeight={imgHeight}
          cropBox={cropBox}
          aspectPreset={cropAspectPreset}
          customRatio={customRatio}
          onCropChange={setCropBox}
          className={stageClassName}
        />

        {inlineError && (
          <div
            role="alert"
            className="border-t border-destructive/30 bg-destructive/10 px-4 py-1.5 text-xs text-destructive"
          >
            {inlineError}
          </div>
        )}

        {allowAltText && (
          <div className="flex shrink-0 items-center gap-2 border-t border-border bg-card px-4 py-2">
            <Label
              htmlFor="image-editor-alt"
              className="shrink-0 text-xs font-semibold text-muted-foreground"
            >
              Alt Text:
            </Label>
            <Input
              id="image-editor-alt"
              type="text"
              placeholder="Image description (e.g. Architecture diagram)"
              value={altText}
              onChange={(e) => setAltText(e.target.value)}
              className="h-8 flex-1 text-xs"
            />
          </div>
        )}

        <div
          data-slot="image-editor-footer"
          className="flex h-11 shrink-0 items-center justify-between border-t border-border bg-muted/20 px-4 sm:px-5"
        >
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              className="h-7 gap-1 text-xs text-muted-foreground hover:text-foreground"
            >
              <Upload className="size-3" />
              <span>Change Image</span>
            </Button>
            {!showHeader && showDimensions && imgWidth > 0 && (
              <span className="hidden font-mono text-[11px] text-muted-foreground sm:inline">
                {imgWidth} &times; {imgHeight}px
              </span>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.[0]) handleFileSelect(e.target.files[0])
              }}
            />
          </div>

          <div className="flex items-center gap-2">
            {onCancel && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onCancel}
                disabled={busy}
                className="h-7 text-xs"
              >
                {cancelLabel}
              </Button>
            )}

            <Button
              type="button"
              size="sm"
              onClick={() => void handleSubmit()}
              disabled={busy}
              className="h-7 gap-1.5 text-xs font-semibold"
            >
              {busy ? (
                <>
                  <Spinner className="size-3" />
                  <span>Processing...</span>
                </>
              ) : (
                <>
                  <CropIcon className="size-3" />
                  <span>{submitLabel}</span>
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </TooltipProvider>
  )
}
