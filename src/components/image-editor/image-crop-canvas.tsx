"use client"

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
    try {
      ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
    } catch {
      // ignored
    }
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
    const clamp = (val: number, min: number, max: number) =>
      Math.max(min, Math.min(max, val))

    const targetRatio = resolveAspectRatio(aspectPreset, customRatio)

    if (dragType === "move") {
      next.x = clamp(orig.x + deltaX, 0, 100 - orig.w)
      next.y = clamp(orig.y + deltaY, 0, 100 - orig.h)
    } else if (targetRatio === null) {
      if (dragType === "se") {
        next.w = clamp(orig.w + deltaX, 5, 100 - orig.x)
        next.h = clamp(orig.h + deltaY, 5, 100 - orig.y)
      } else if (dragType === "nw") {
        const newX = clamp(orig.x + deltaX, 0, orig.x + orig.w - 5)
        const newY = clamp(orig.y + deltaY, 0, orig.y + orig.h - 5)
        next.w = orig.w + (orig.x - newX)
        next.h = orig.h + (orig.y - newY)
        next.x = newX
        next.y = newY
      } else if (dragType === "ne") {
        const newY = clamp(orig.y + deltaY, 0, orig.y + orig.h - 5)
        next.w = clamp(orig.w + deltaX, 5, 100 - orig.x)
        next.h = orig.h + (orig.y - newY)
        next.y = newY
      } else if (dragType === "sw") {
        const newX = clamp(orig.x + deltaX, 0, orig.x + orig.w - 5)
        next.w = orig.w + (orig.x - newX)
        next.h = clamp(orig.h + deltaY, 5, 100 - orig.y)
        next.x = newX
      } else if (dragType === "n") {
        const newY = clamp(orig.y + deltaY, 0, orig.y + orig.h - 5)
        next.h = orig.h + (orig.y - newY)
        next.y = newY
      } else if (dragType === "s") {
        next.h = clamp(orig.h + deltaY, 5, 100 - orig.y)
      } else if (dragType === "w") {
        const newX = clamp(orig.x + deltaX, 0, orig.x + orig.w - 5)
        next.w = orig.w + (orig.x - newX)
        next.x = newX
      } else if (dragType === "e") {
        next.w = clamp(orig.w + deltaX, 5, 100 - orig.x)
      }
    } else {
      const ratioFactor = imgWidth / (imgHeight || 1) / targetRatio
      const minW = Math.max(5, 5 / ratioFactor)
      const minH = minW * ratioFactor
      const right = orig.x + orig.w
      const bottom = orig.y + orig.h
      const centerX = orig.x + orig.w / 2
      const centerY = orig.y + orig.h / 2

      if (dragType === "se") {
        const rawW = orig.w + deltaX
        const rawH = orig.h + deltaY
        const candW =
          Math.abs(deltaX) >= Math.abs(deltaY / ratioFactor)
            ? rawW
            : rawH / ratioFactor
        const maxW = Math.min(100 - orig.x, (100 - orig.y) / ratioFactor)
        next.w = clamp(candW, minW, Math.max(minW, maxW))
        next.h = next.w * ratioFactor
      } else if (dragType === "nw") {
        const rawW = orig.w - deltaX
        const rawH = orig.h - deltaY
        const candW =
          Math.abs(deltaX) >= Math.abs(deltaY / ratioFactor)
            ? rawW
            : rawH / ratioFactor
        const maxW = Math.min(right, bottom / ratioFactor)
        next.w = clamp(candW, minW, Math.max(minW, maxW))
        next.h = next.w * ratioFactor
        next.x = right - next.w
        next.y = bottom - next.h
      } else if (dragType === "ne") {
        const rawW = orig.w + deltaX
        const rawH = orig.h - deltaY
        const candW =
          Math.abs(deltaX) >= Math.abs(deltaY / ratioFactor)
            ? rawW
            : rawH / ratioFactor
        const maxW = Math.min(100 - orig.x, bottom / ratioFactor)
        next.w = clamp(candW, minW, Math.max(minW, maxW))
        next.h = next.w * ratioFactor
        next.y = bottom - next.h
      } else if (dragType === "sw") {
        const rawW = orig.w - deltaX
        const rawH = orig.h + deltaY
        const candW =
          Math.abs(deltaX) >= Math.abs(deltaY / ratioFactor)
            ? rawW
            : rawH / ratioFactor
        const maxW = Math.min(right, (100 - orig.y) / ratioFactor)
        next.w = clamp(candW, minW, Math.max(minW, maxW))
        next.h = next.w * ratioFactor
        next.x = right - next.w
      } else if (dragType === "n") {
        const maxH = Math.min(bottom, 100 * ratioFactor)
        next.h = clamp(orig.h - deltaY, minH, Math.max(minH, maxH))
        next.w = next.h / ratioFactor
        next.x = clamp(centerX - next.w / 2, 0, 100 - next.w)
        next.y = bottom - next.h
      } else if (dragType === "s") {
        const maxH = Math.min(100 - orig.y, 100 * ratioFactor)
        next.h = clamp(orig.h + deltaY, minH, Math.max(minH, maxH))
        next.w = next.h / ratioFactor
        next.x = clamp(centerX - next.w / 2, 0, 100 - next.w)
      } else if (dragType === "w") {
        const maxW = Math.min(right, 100 / ratioFactor)
        next.w = clamp(orig.w - deltaX, minW, Math.max(minW, maxW))
        next.h = next.w * ratioFactor
        next.x = right - next.w
        next.y = clamp(centerY - next.h / 2, 0, 100 - next.h)
      } else if (dragType === "e") {
        const maxW = Math.min(100 - orig.x, 100 / ratioFactor)
        next.w = clamp(orig.w + deltaX, minW, Math.max(minW, maxW))
        next.h = next.w * ratioFactor
        next.y = clamp(centerY - next.h / 2, 0, 100 - next.h)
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
          data-slot="image-crop-selection"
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
              data-crop-handle={handle}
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
              data-crop-handle={handle}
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
