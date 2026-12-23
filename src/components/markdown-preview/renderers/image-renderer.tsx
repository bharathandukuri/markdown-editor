"use client"

import * as React from "react"
import { ImageOff, Loader2, ZoomIn } from "lucide-react"
import { cn } from "@/lib/utils"
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog"
import { ImageAssetsContext } from "./contexts"

export interface ImageRendererProps
  extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, "src"> {
  src?: string | Blob
  alt?: string
  className?: string
}

export function ImageRenderer({
  src: rawSrcInput,
  alt: altRaw = "Illustration",
  className,
  ...props
}: ImageRendererProps) {
  const { assets, resolveAssetUrl } = React.useContext(ImageAssetsContext)
  const rawSrc = typeof rawSrcInput === "string" ? rawSrcInput : undefined
  const sizeMatch = /\|(\d{2,4})$/.exec(altRaw)
  const alt = altRaw.replace(/\|\d{2,4}$/, "")
  const widthPx = sizeMatch ? Number(sizeMatch[1]) : undefined

  const resolvedCustom = rawSrc ? resolveAssetUrl?.(rawSrc) : undefined
  const src =
    resolvedCustom ??
    (rawSrc?.startsWith("asset:") ? assets[rawSrc.slice(6)] : rawSrc)

  const [isLoading, setIsLoading] = React.useState(true)
  const [hasError, setHasError] = React.useState(false)
  const [isZoomed, setIsZoomed] = React.useState(false)
  const [prevSrc, setPrevSrc] = React.useState(src)
  const imgRef = React.useRef<HTMLImageElement>(null)

  if (prevSrc !== src) {
    setPrevSrc(src)
    setIsLoading(true)
    setHasError(false)
  }

  React.useEffect(() => {
    if (imgRef.current?.complete && imgRef.current.naturalWidth > 0) {
      setIsLoading(false)
    }
  }, [src])

  if (!src) {
    return (
      <span
        className={cn(
          "my-2 inline-flex items-center gap-2 rounded-md border border-dashed border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground select-none",
          className
        )}
      >
        <ImageOff className="size-4 text-muted-foreground/80" />
        <span>Missing embedded image: {alt}</span>
      </span>
    )
  }

  if (hasError) {
    return (
      <span
        className={cn(
          "my-2 inline-flex items-center gap-2 rounded-md border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground select-none",
          className
        )}
      >
        <ImageOff className="size-4 text-muted-foreground/80" />
        <span>Failed to load image: {alt}</span>
      </span>
    )
  }

  return (
    <>
      <button
        type="button"
        data-not-typeset
        onClick={() => setIsZoomed(true)}
        aria-label={`View full-size image: ${alt}`}
        className="group relative my-1 inline-block max-w-full cursor-zoom-in rounded-lg border-0 bg-transparent p-0 text-left align-top focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
      >
        {isLoading && (
          <span className="absolute inset-0 flex items-center justify-center rounded-lg border border-border bg-muted/30 p-4">
            <Loader2 className="size-4 animate-spin text-muted-foreground" />
          </span>
        )}
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          style={widthPx ? { width: widthPx } : undefined}
          onLoad={() => {
            setIsLoading(false)
            setHasError(false)
          }}
          onError={() => {
            setIsLoading(false)
            setHasError(true)
          }}
          className={cn(
            "inline-block h-auto max-h-[32rem] max-w-full rounded-lg border border-border bg-card object-contain shadow-xs transition-opacity duration-200",
            isLoading ? "opacity-40" : "opacity-100",
            className
          )}
          {...props}
        />
        {!isLoading && (
          <span className="absolute right-2 bottom-2 hidden rounded bg-background/85 p-1 text-muted-foreground shadow-xs group-hover:flex">
            <ZoomIn className="size-3.5" />
          </span>
        )}
      </button>

      <Dialog open={isZoomed} onOpenChange={setIsZoomed}>
        <DialogContent className="flex max-w-4xl flex-col items-center justify-center gap-3 border border-border bg-background/95 p-4 shadow-2xl backdrop-blur-sm sm:max-w-4xl">
          <DialogTitle className="sr-only">
            {alt ? `Full-size image view: ${alt}` : "Full-size image preview"}
          </DialogTitle>
          <img
            src={src}
            alt={alt}
            className="max-h-[82vh] max-w-full rounded-md border border-border bg-card object-contain"
          />
          {alt && (
            <p className="text-center text-xs font-medium text-muted-foreground">
              {alt}
            </p>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
