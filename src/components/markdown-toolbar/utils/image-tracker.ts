import type { UploadedImage } from "../types"

const ASSET_REGEX = /asset:([A-Za-z0-9_-]{4,64})/g
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024

export const assetUrl = (id: string) => `asset:${id}`
export const newAssetId = () =>
  `img-${crypto.randomUUID().replace(/-/g, "").slice(0, 10)}`

export function extractFileIdsFromMarkdown(content: string): string[] {
  if (!content) return []
  return Array.from(
    new Set(Array.from(content.matchAll(ASSET_REGEX), (m) => m[1]))
  )
}

export function syncImageReferences(
  content: string,
  images: UploadedImage[]
) {
  const active = new Set(extractFileIdsFromMarkdown(content))
  const referencedImages = images.filter((img) => active.has(img.fileId))
  const unusedImages = images.filter((img) => !active.has(img.fileId))
  return {
    referencedImages,
    unusedImages,
    referencedCount: referencedImages.length,
    unusedCount: unusedImages.length,
  }
}

export function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () =>
      reject(reader.error ?? new Error("Could not read file"))
    reader.readAsDataURL(file)
  })
}

export async function fileToUploadedImage(file: File): Promise<UploadedImage> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Only image files are supported.")
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error("Image size must be less than 10MB.")
  }
  return {
    fileId: newAssetId(),
    url: await readFileAsDataUrl(file),
    originalFileName: file.name || "pasted-image.png",
    size: file.size,
    contentType: file.type,
    uploadedAt: new Date().toISOString(),
  }
}

export async function openImageInNewTab(url: string) {
  if (!url.startsWith("data:")) {
    window.open(url, "_blank", "noopener,noreferrer")
    return
  }
  const blob = await (await fetch(url)).blob()
  const objectUrl = URL.createObjectURL(blob)
  window.open(objectUrl, "_blank", "noopener,noreferrer")
  setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000)
}
