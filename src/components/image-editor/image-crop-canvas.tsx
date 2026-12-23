import * as React from "react"
import { cn } from "@/lib/utils"
import { resolveAspectRatio } from "./canvas-utils"
import type {
  AspectPreset,
  CropBox,
  CustomAspectRatio,
  DragHandle,
} from "./types"

export interface ImageCropCanvasProps {
  src: string
  imgWidth: number
  imgHeight: number
  cropBox: CropBox
  aspectPreset: AspectPreset
  customRatio: CustomAspectRatio
  onCropChange: (box: CropBox) => void
  className?: string
}

const CORNER_HANDLES: { handle: DragHandle; className: string }[] = [
  { handle: "nw", className: "-top-2 -left-2 cursor-nwse-resize" },
  { handle: "ne", className: "-top-2 -right-2 cursor-nesw-resize" },
  { handle: "se", className: "-right-2 -bottom-2 cursor-nwse-resize" },
  { handle: "sw", className: "-bottom-2 -left-2 cursor-nesw-resize" },
]

const EDGE_HANDLES: { handle: DragHandle; className: string }[] = [
  {
    handle: "n",
    className: "-top-1.5 left-1/2 h-3 w-6 -translate-x-1/2 cursor-ns-resize",
  },
  {
    handle: "s",
    className: "-bottom-1.5 left-1/2 h-3 w-6 -translate-x-1/2 cursor-ns-resize",
  },
  {
    handle: "w",
    className: "top-1/2 -left-1.5 h-6 w-3 -translate-y-1/2 cursor-ew-resize",
  },
  {
    handle: "e",
    className: "top-1/2 -right-1.5 h-6 w-3 -translate-y-1/2 cursor-ew-resize",
  },
]

export function ImageCropCanvas({
  src,
  imgWidth,
  imgHeight,
  cropBox,
  aspectPreset,
  customRatio,
  onCropChange,
  className,
}: ImageCropCanvasProps) {
  const [dragType, setDragType] = React.useState<DragHandle | null>(null)
  const containerRef = React.useRef<HTMLDivElement>(null)
  const dragStartRef = React.useRef<{
    clientX: number
    clientY: number
    box: CropBox
  }>({
    clientX: 0,
    clientY: 0,
    box: { x: 0, y: 0, w: 100, h: 100 },
  })

  const handlePointerDown = (e: React.PointerEvent, type: DragHandle) => {
    e.preventDefault()
    e.stopPropagation()
    setDragType(type)
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      box: { ...cropBox },
    }
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
  }

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragType || !containerRef.current) return
    e.preventDefault()

    const rect = containerRef.current.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return

    const deltaX =
      ((e.clientX - dragStartRef.current.clientX) / rect.width) * 100
    const deltaY =
      ((e.clientY - dragStartRef.current.clientY) / rect.height) * 100
    const orig = dragStartRef.current.box
    const next = { ...orig }

    if (dragType === "move") {
      next.x = Math.max(0, Math.min(100 - orig.w, orig.x + deltaX))
      next.y = Math.max(0, Math.min(100 - orig.h, orig.y + deltaY))
    } else if (dragType === "se") {
      next.w = Math.max(5, Math.min(100 - orig.x, orig.w + deltaX))
      next.h = Math.max(5, Math.min(100 - orig.y, orig.h + deltaY))
    } else if (dragType === "nw") {
      const newX = Math.max(0, Math.min(orig.x + orig.w - 5, orig.x + deltaX))
      const newY = Math.max(0, Math.min(orig.y + orig.h - 5, orig.y + deltaY))
      next.w = orig.w + (orig.x - newX)
      next.h = orig.h + (orig.y - newY)
      next.x = newX
      next.y = newY
    } else if (dragType === "ne") {
      const newY = Math.max(0, Math.min(orig.y + orig.h - 5, orig.y + deltaY))
      next.w = Math.max(5, Math.min(100 - orig.x, orig.w + deltaX))
      next.h = orig.h + (orig.y - newY)
      next.y = newY
    } else if (dragType === "sw") {
      const newX = Math.max(0, Math.min(orig.x + orig.w - 5, orig.x + deltaX))
      next.w = orig.w + (orig.x - newX)
      next.h = Math.max(5, Math.min(100 - orig.y, orig.h + deltaY))
      next.x = newX
    } else if (dragType === "n") {
      const newY = Math.max(0, Math.min(orig.y + orig.h - 5, orig.y + deltaY))
      next.h = orig.h + (orig.y - newY)
      next.y = newY
    } else if (dragType === "s") {
      next.h = Math.max(5, Math.min(100 - orig.y, orig.h + deltaY))
    } else if (dragType === "w") {
      const newX = Math.max(0, Math.min(orig.x + orig.w - 5, orig.x + deltaX))
      next.w = orig.w + (orig.x - newX)
      next.x = newX
    } else if (dragType === "e") {
      next.w = Math.max(5, Math.min(100 - orig.x, orig.w + deltaX))
    }

    const targetRatio = resolveAspectRatio(aspectPreset, customRatio)
    if (targetRatio !== null) {
      const ratioFactor = imgWidth / (imgHeight || 1) / targetRatio
      if (dragType === "n" || dragType === "s") {
        next.w = Math.min(100 - next.x, Math.max(5, next.h / ratioFactor))
        next.h = Math.min(100 - next.y, next.w * ratioFactor)
      } else if (dragType !== "move") {
        next.h = Math.min(100 - next.y, Math.max(5, next.w * ratioFactor))
        next.w = Math.min(100 - next.x, next.h / ratioFactor)
      }
    }

    onCropChange(next)
  }

  const handlePointerUp = (e: React.PointerEvent) => {
    setDragType(null)
    try {
      ;(e.target as HTMLElement).releasePointerCapture(e.pointerId)
    } catch {
      // ignored
    }
  }

  const cropPixelWidth = Math.round((cropBox.w / 100) * (imgWidth || 1))
  const cropPixelHeight = Math.round((cropBox.h / 100) * (imgHeight || 1))

  return (
    <div
      data-slot="image-editor-stage"
      className={cn(
        "relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-neutral-950 p-3 select-none",
        className
      )}
    >
      <div
        ref={containerRef}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        className="relative inline-block max-h-full max-w-full"
      >
        <img
          src={src}
          alt="Preview"
          className="pointer-events-none max-h-[58vh] max-w-full rounded object-contain"
        />

        <div
          style={{
            position: "absolute",
            left: `${cropBox.x}%`,
            top: `${cropBox.y}%`,
            width: `${cropBox.w}%`,
            height: `${cropBox.h}%`,
          }}
          onPointerDown={(e) => handlePointerDown(e, "move")}
          className="cursor-move touch-none border border-white shadow-[0_0_0_9999px_rgba(0,0,0,0.65)]"
        >
          <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
            <div className="border-r border-b border-white/25" />
            <div className="border-r border-b border-white/25" />
            <div className="border-b border-white/25" />
            <div className="border-r border-b border-white/25" />
            <div className="border-r border-b border-white/25" />
            <div className="border-b border-white/25" />
            <div className="border-r border-b border-white/25" />
            <div className="border-r border-b border-white/25" />
            <div />
          </div>

          <div className="pointer-events-none absolute right-1 bottom-1 rounded bg-black/75 px-1 py-0.5 font-mono text-[9px] text-white">
            {cropPixelWidth} &times; {cropPixelHeight}px
          </div>

          {CORNER_HANDLES.map(({ handle, className: cls }) => (
            <div
              key={handle}
              onPointerDown={(e) => handlePointerDown(e, handle)}
              className={cn(
                "absolute size-4 rounded-xs border-2 border-white bg-primary shadow-sm",
                cls
              )}
            />
          ))}

          {EDGE_HANDLES.map(({ handle, className: cls }) => (
            <div
              key={handle}
              onPointerDown={(e) => handlePointerDown(e, handle)}
              className={cn(
                "absolute rounded-full border border-white bg-primary shadow-sm",
                cls
              )}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
