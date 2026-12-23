import type { AspectPreset, CropBox, CustomAspectRatio } from "./types"

const EXT: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/webp": ".webp",
}

export function outputTypeFor(
  file: File | null,
  preference: "auto" | "image/png" | "image/jpeg" | "image/webp" = "auto"
) {
  if (preference !== "auto") return preference
  return file?.type === "image/jpeg" || file?.type === "image/webp"
    ? file.type
    : "image/png"
}

export function extensionForMime(mime: string) {
  return EXT[mime] ?? ".png"
}

export function resolveAspectRatio(
  preset: AspectPreset,
  customRatio: CustomAspectRatio
): number | null {
  if (preset === "free") return null
  if (preset === "1:1") return 1
  if (preset === "4:3") return 4 / 3
  if (preset === "16:9") return 16 / 9
  const w = Number(customRatio.width)
  const h = Number(customRatio.height)
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) {
    return 1
  }
  return w / h
}

export function calculatePresetBox(
  preset: AspectPreset,
  width: number,
  height: number,
  customRatio: CustomAspectRatio = { width: 3, height: 2 }
): CropBox {
  const targetRatio = resolveAspectRatio(preset, customRatio)
  if (targetRatio === null) {
    return { x: 0, y: 0, w: 100, h: 100 }
  }

  const imgRatio = width / (height || 1)
  const ratioFactor = imgRatio / targetRatio
  let w: number
  let h: number

  if (ratioFactor >= 1) {
    h = 80
    w = h / ratioFactor
    if (w < 5) {
      w = 5
      h = Math.min(96, w * ratioFactor)
    }
  } else {
    w = 80
    h = w * ratioFactor
    if (h < 5) {
      h = 5
      w = Math.min(96, h / ratioFactor)
    }
  }

  return {
    x: Math.max(0, (100 - w) / 2),
    y: Math.max(0, (100 - h) / 2),
    w,
    h,
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    if (src.startsWith("http://") || src.startsWith("https://")) {
      img.crossOrigin = "anonymous"
    }
    img.onload = () => resolve(img)
    img.onerror = (err) => reject(err)
    img.src = src
  })
}

function canvasToResult(
  canvas: HTMLCanvasElement,
  mime = "image/png",
  quality?: number
): Promise<{ url: string; width: number; height: number; blob: Blob }> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          try {
            const dataUrl = canvas.toDataURL(mime)
            resolve({
              url: dataUrl,
              width: canvas.width,
              height: canvas.height,
              blob: new Blob([], { type: mime }),
            })
          } catch (e) {
            reject(e)
          }
          return
        }
        resolve({
          url: URL.createObjectURL(blob),
          width: canvas.width,
          height: canvas.height,
          blob,
        })
      },
      mime,
      quality
    )
  })
}

export async function rotateImageOnCanvas(src: string, degrees: 90 | 180 | 270) {
  const img = await loadImage(src)
  const canvas = document.createElement("canvas")
  const quarter = degrees === 90 || degrees === 270
  canvas.width = quarter ? img.naturalHeight : img.naturalWidth
  canvas.height = quarter ? img.naturalWidth : img.naturalHeight

  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("Canvas context unavailable")

  ctx.translate(canvas.width / 2, canvas.height / 2)
  ctx.rotate((degrees * Math.PI) / 180)
  ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2)
  return canvasToResult(canvas)
}

export async function flipImageOnCanvas(
  src: string,
  horizontal: boolean,
  vertical: boolean
) {
  const img = await loadImage(src)
  const canvas = document.createElement("canvas")
  canvas.width = img.naturalWidth
  canvas.height = img.naturalHeight

  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("Canvas context unavailable")

  ctx.translate(canvas.width / 2, canvas.height / 2)
  ctx.scale(horizontal ? -1 : 1, vertical ? -1 : 1)
  ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2)
  return canvasToResult(canvas)
}

export async function cropImageToBlob(
  src: string,
  cropBox: CropBox,
  mime: string,
  quality = 0.92
): Promise<{ blob: Blob; width: number; height: number }> {
  const img = await loadImage(src)
  const isFull =
    cropBox.x <= 0.5 &&
    cropBox.y <= 0.5 &&
    cropBox.w >= 99.5 &&
    cropBox.h >= 99.5

  const cropX = isFull ? 0 : (cropBox.x / 100) * img.naturalWidth
  const cropY = isFull ? 0 : (cropBox.y / 100) * img.naturalHeight
  const cropW = isFull
    ? img.naturalWidth
    : (cropBox.w / 100) * img.naturalWidth
  const cropH = isFull
    ? img.naturalHeight
    : (cropBox.h / 100) * img.naturalHeight

  const canvas = document.createElement("canvas")
  canvas.width = Math.max(1, Math.round(cropW))
  canvas.height = Math.max(1, Math.round(cropH))

  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("Canvas context unavailable")

  ctx.drawImage(
    img,
    cropX,
    cropY,
    cropW,
    cropH,
    0,
    0,
    canvas.width,
    canvas.height
  )

  const res = await canvasToResult(canvas, mime, quality)
  URL.revokeObjectURL(res.url)
  return { blob: res.blob, width: canvas.width, height: canvas.height }
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () =>
      reject(reader.error ?? new Error("Could not read image"))
    reader.readAsDataURL(blob)
  })
}
