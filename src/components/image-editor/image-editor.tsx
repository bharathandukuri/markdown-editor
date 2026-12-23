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
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Spinner } from "@/components/ui/spinner"
import { toast } from "sonner"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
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

export function ImageEditor({
  initialFile,
  initialSrc = null,
  initialAlt = "",
  aspectPresets = DEFAULT_PRESETS,
  defaultAspect = "free",
  defaultCustomRatio = { width: 3, height: 2 },
  maxFileSizeBytes = 10 * 1024 * 1024,
  allowAltText = true,
  allowTransform = true,
  allowPaste = true,
  showHeader = false,
  submitLabel = "Apply & Insert Image",
  cancelLabel = "Cancel",
  isSubmitting: externalSubmitting = false,
  onApply,
  onCancel,
  onError,
  onImageChange,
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

  const [altText, setAltText] = React.useState(() => {
    if (initialAlt) return initialAlt
    if (initialFile && initialFile.type.startsWith("image/")) {
      return initialFile.name.replace(/\.[^/.]+$/, "")
    }
    return ""
  })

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

  const fileInputRef = React.useRef<HTMLInputElement>(null)
  const createdBlobUrlsRef = React.useRef<Set<string>>(new Set())

  const reportError = React.useCallback(
    (title: string, message: string) => {
      if (onError) {
        onError(new Error(message))
      } else {
        toast.error(title, { description: message })
      }
    },
    [onError]
  )

  React.useEffect(() => {
    if (!imageSrc) {
      onImageChange?.(null)
      return
    }
    const img = new Image()
    if (imageSrc.startsWith("http://") || imageSrc.startsWith("https://")) {
      img.crossOrigin = "anonymous"
    }
    img.onload = () => {
      setImgWidth(img.naturalWidth)
      setImgHeight(img.naturalHeight)
      onImageChange?.({ width: img.naturalWidth, height: img.naturalHeight })
      if (originalWidth === 0) {
        setOriginalWidth(img.naturalWidth)
        setOriginalHeight(img.naturalHeight)
        if (defaultAspect !== "free") {
          setCropBox(
            calculatePresetBox(
              defaultAspect,
              img.naturalWidth,
              img.naturalHeight,
              customRatio
            )
          )
        }
      }
    }
    img.src = imageSrc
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
    }
  }, [originalSrc])

  const handleFileSelect = React.useCallback(
    (file: File) => {
      if (!file.type.startsWith("image/")) {
        reportError(
          "Invalid File Type",
          "Please select an image file (PNG, JPEG, WebP, GIF, SVG)."
        )
        return
      }
      if (file.size > maxFileSizeBytes) {
        reportError(
          "File Too Large",
          `Image size must be less than ${Math.round(maxFileSizeBytes / (1024 * 1024))}MB.`
        )
        return
      }
      if (originalSrc && originalSrc.startsWith("blob:")) {
        URL.revokeObjectURL(originalSrc)
      }

      const url = URL.createObjectURL(file)
      setSelectedFile(file)
      setOriginalSrc(url)
      setImageSrc(url)
      setIsModified(false)
      setCropAspectPreset(defaultAspect)

      const img = new Image()
      img.onload = () => {
        setImgWidth(img.naturalWidth)
        setImgHeight(img.naturalHeight)
        setOriginalWidth(img.naturalWidth)
        setOriginalHeight(img.naturalHeight)
        setCropBox(
          calculatePresetBox(
            defaultAspect,
            img.naturalWidth,
            img.naturalHeight,
            customRatio
          )
        )
      }
      img.src = url

      if (!altText) {
        setAltText(file.name.replace(/\.[^/.]+$/, ""))
      }
    },
    [altText, customRatio, defaultAspect, maxFileSizeBytes, originalSrc, reportError]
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
            handleFileSelect(file)
            toast.success("Image Pasted", {
              description: "Loaded image from clipboard.",
            })
            return
          }
        }
      }
    }

    window.addEventListener("paste", handlePaste)
    return () => window.removeEventListener("paste", handlePaste)
  }, [allowPaste, handleFileSelect])

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    if (e.dataTransfer.files?.[0]) {
      handleFileSelect(e.dataTransfer.files[0])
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
      reportError("Rotate Failed", "Could not rotate the image.")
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
        "Flip Failed",
        `Could not flip the image ${horizontal ? "horizontally" : "vertically"}.`
      )
    }
  }

  const handleResetAll = () => {
    if (!originalSrc) return
    setImageSrc(originalSrc)
    setImgWidth(originalWidth)
    setImgHeight(originalHeight)
    setCropBox({ x: 0, y: 0, w: 100, h: 100 })
    setCropAspectPreset("free")
    setIsModified(false)
  }

  const handleSetCropPreset = (preset: AspectPreset) => {
    setCropAspectPreset(preset)
    setCropBox(calculatePresetBox(preset, imgWidth, imgHeight, customRatio))
  }

  const handleCustomRatioChange = (
    axis: "width" | "height",
    rawValue: string
  ) => {
    const parsed = Number(rawValue)
    const nextRatio: CustomAspectRatio = {
      ...customRatio,
      [axis]: Number.isFinite(parsed) && parsed > 0 ? parsed : 1,
    }
    setCustomRatio(nextRatio)
    if (cropAspectPreset === "custom") {
      setCropBox(
        calculatePresetBox("custom", imgWidth, imgHeight, nextRatio)
      )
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
      reportError("No Image", "Please select an image file first.")
      return
    }
    setIsBusy(true)
    try {
      let file: File
      let outWidth = imgWidth
      let outHeight = imgHeight
      const modified = isModified || isCropActive

      if (selectedFile && !modified) {
        file = selectedFile
      } else {
        const mime = outputTypeFor(selectedFile)
        const base = selectedFile
          ? selectedFile.name.replace(/\.[^/.]+$/, "")
          : "edited-image"
        const cropped = await cropImageToBlob(imageSrc, cropBox, mime)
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
      reportError("Could Not Process Image", msg)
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
          onDragOver={(e) => e.preventDefault()}
          onClick={() => fileInputRef.current?.click()}
          className="flex w-full cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-border/80 bg-muted/20 px-6 py-10 text-center transition-colors hover:border-primary/50 hover:bg-muted/40"
        >
          <div className="mb-3 flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Upload className="size-6" />
          </div>
          <p className="text-sm font-semibold text-foreground">
            Click to browse, drag &amp; drop, or paste an image (Ctrl+V)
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
        className={cn(
          "flex min-h-0 flex-1 flex-col overflow-hidden",
          className
        )}
      >
        {showHeader && (
          <div className="flex h-11 shrink-0 items-center justify-between border-b border-border bg-card px-4">
            <div className="flex items-center gap-2">
              <div className="flex size-6 items-center justify-center rounded-md bg-primary/10 text-primary">
                <ImageIcon className="size-3.5" />
              </div>
              <span className="text-xs font-semibold text-foreground">
                Crop &amp; Edit Image
              </span>
              {imgWidth > 0 && (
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

        {/* Toolbar: Aspect Presets (including Custom Ratio) + Transform */}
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
                  min={1}
                  step="any"
                  aria-label="Custom ratio width"
                  value={customRatio.width}
                  onChange={(e) =>
                    handleCustomRatioChange("width", e.target.value)
                  }
                  className="h-5 w-12 border-0 bg-transparent px-1 py-0 text-center font-mono text-[11px] focus-visible:ring-0"
                />
                <span className="text-[11px] text-muted-foreground">:</span>
                <Input
                  type="number"
                  min={1}
                  step="any"
                  aria-label="Custom ratio height"
                  value={customRatio.height}
                  onChange={(e) =>
                    handleCustomRatioChange("height", e.target.value)
                  }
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

          {allowTransform && (
            <div className="flex items-center gap-1.5">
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
            </div>
          )}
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
              placeholder="Image description (inserted as ![alt](url))"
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
          <div>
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
