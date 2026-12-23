"use client"

import * as React from "react"
import { Image as ImageIcon, Upload } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { ImageEditor } from "./image-editor"
import type { ImageEditorDialogProps, ImageEditorResult } from "./types"

export function ImageEditorDialog({
  open,
  isOpen,
  onOpenChange,
  onClose,
  title = "Crop & Edit Image",
  emptyTitle = "Upload Image",
  initialFile,
  initialSrc,
  onApply,
  ...editorProps
}: ImageEditorDialogProps) {
  const [dimensions, setDimensions] = React.useState<{
    width: number
    height: number
  } | null>(null)
  const [isApplying, setIsApplying] = React.useState(false)
  const applyingRef = React.useRef(false)

  const resolvedOpen = open ?? isOpen ?? false
  const hasImage =
    dimensions !== null ||
    Boolean(
      (initialFile && initialFile.type.startsWith("image/")) || initialSrc
    )

  const closeDialog = React.useCallback(() => {
    setDimensions(null)
    onOpenChange?.(false)
    onClose?.()
  }, [onOpenChange, onClose])

  const handleOpenChange = (next: boolean) => {
    if (!next && applyingRef.current) return
    onOpenChange?.(next)
    if (!next) {
      setDimensions(null)
      onClose?.()
    }
  }

  const handleApply = async (result: ImageEditorResult) => {
    applyingRef.current = true
    setIsApplying(true)
    try {
      await onApply(result)
      applyingRef.current = false
      closeDialog()
    } finally {
      applyingRef.current = false
      setIsApplying(false)
    }
  }

  return (
    <Dialog open={resolvedOpen} onOpenChange={handleOpenChange}>
      {resolvedOpen && (
        <DialogContent
          className={
            hasImage
              ? "flex h-[88vh] max-h-[88vh] w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-4xl"
              : "p-5 sm:max-w-lg"
          }
        >
          <DialogHeader
            className={
              hasImage
                ? "flex h-11 shrink-0 flex-row items-center justify-between border-b border-border bg-card px-4 py-0 sm:px-5"
                : "flex flex-row items-center justify-between border-b border-border pb-3"
            }
          >
            <div className="flex items-center gap-2">
              <div
                className={
                  hasImage
                    ? "flex size-6 items-center justify-center rounded-md bg-primary/10 text-primary"
                    : "flex size-7 items-center justify-center rounded-md bg-primary/10 text-primary"
                }
              >
                {hasImage ? (
                  <ImageIcon className="size-3.5" />
                ) : (
                  <Upload className="size-4" />
                )}
              </div>
              <DialogTitle
                className={
                  hasImage
                    ? "text-xs font-semibold text-foreground"
                    : "text-sm font-semibold text-foreground"
                }
              >
                {hasImage ? title : emptyTitle}
              </DialogTitle>
              {hasImage && dimensions && (
                <Badge
                  variant="outline"
                  className="font-mono text-[10px] font-normal text-muted-foreground"
                >
                  {dimensions.width} &times; {dimensions.height}px
                </Badge>
              )}
            </div>
          </DialogHeader>

          <ImageEditor
            {...editorProps}
            initialFile={initialFile}
            initialSrc={initialSrc}
            showHeader={false}
            isSubmitting={isApplying}
            onImageChange={setDimensions}
            onApply={handleApply}
            onCancel={() => handleOpenChange(false)}
          />
        </DialogContent>
      )}
    </Dialog>
  )
}
