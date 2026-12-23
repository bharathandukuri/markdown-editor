import type * as React from "react"

export type AspectPreset = "free" | "1:1" | "4:3" | "16:9" | "custom"

export type DragHandle =
  | "move"
  | "nw"
  | "ne"
  | "se"
  | "sw"
  | "n"
  | "s"
  | "e"
  | "w"

export interface CropBox {
  x: number
  y: number
  w: number
  h: number
}

export interface CustomAspectRatio {
  width: number
  height: number
}

export interface ImageEditorResult {
  file: File
  dataUrl: string
  width: number
  height: number
  alt: string
  wasModified: boolean
}

export interface ImageEditorStatusEvent {
  type: "pasted" | "loaded" | "reset"
  message: string
  file?: File
}

export interface ImageEditorProps {
  /** Preloaded image file to open directly into the editor */
  initialFile?: File | null
  /** Preloaded image URL (data URI or CORS-enabled URL) */
  initialSrc?: string | null
  /** Initial alt text value */
  initialAlt?: string
  /** Available aspect ratio presets. Defaults to ["free", "1:1", "4:3", "16:9", "custom"] */
  aspectPresets?: AspectPreset[]
  /** Initial aspect preset. Defaults to "free" */
  defaultAspect?: AspectPreset
  /** Initial custom ratio when "custom" preset is used. Defaults to 3:2 */
  defaultCustomRatio?: CustomAspectRatio
  /** Output MIME strategy. "auto" preserves JPEG/WebP and encodes others as PNG */
  outputMime?: "auto" | "image/png" | "image/jpeg" | "image/webp"
  /** Output encoder quality (0..1) for lossy formats. Defaults to 0.92 */
  outputQuality?: number
  /** Maximum accepted file size in bytes. Defaults to 10MB */
  maxFileSizeBytes?: number
  /** Show the alt-text input bar. Defaults to true */
  allowAltText?: boolean
  /** Show rotate and flip controls. Defaults to true */
  allowTransform?: boolean
  /** Listen for clipboard image paste. Defaults to true */
  allowPaste?: boolean
  /** Enable drag-and-drop file upload. Defaults to true */
  allowDrop?: boolean
  /** Render the built-in top header when used standalone. Defaults to false */
  showHeader?: boolean
  /** Show image pixel dimensions in the footer/header. Defaults to true */
  showDimensions?: boolean
  /** Primary action button label. Defaults to "Apply & Insert Image" */
  submitLabel?: string
  /** Cancel action button label. Defaults to "Cancel" */
  cancelLabel?: string
  /** External busy/submitting state */
  isSubmitting?: boolean
  /** Called with the processed file, dimensions, and alt text */
  onApply: (result: ImageEditorResult) => void | Promise<void>
  /** Optional cancel handler (shows Cancel button when provided) */
  onCancel?: () => void
  /** Optional error callback (e.g. connect to your toast/alert UI) */
  onError?: (error: Error) => void
  /** Optional status callback for non-error events (paste, load, reset) */
  onStatus?: (event: ImageEditorStatusEvent) => void
  /** Notifies parent when an image is loaded or cleared (useful for dialog sizing) */
  onImageChange?: (dimensions: { width: number; height: number } | null) => void
  /** Optional custom toolbar slot appended to the right side of the editor toolbar */
  renderToolbarExtra?: React.ReactNode
  /** Additional classes for the root container */
  className?: string
  /** Additional classes for the canvas stage */
  stageClassName?: string
}

export interface ImageEditorDialogProps
  extends Omit<ImageEditorProps, "showHeader" | "onCancel"> {
  /** Controlled open state (shadcn convention) */
  open?: boolean
  /** Alias for `open` */
  isOpen?: boolean
  /** Controlled open change callback (shadcn convention) */
  onOpenChange?: (open: boolean) => void
  /** Alias for closing the dialog */
  onClose?: () => void
  /** Dialog title when an image is loaded. Defaults to "Crop & Edit Image" */
  title?: string
  /** Dialog title in empty dropzone state. Defaults to "Upload Image" */
  emptyTitle?: string
}
