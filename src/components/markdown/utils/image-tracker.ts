import type { UploadedImage } from "../types"

/**
 * Images live inside the document itself. In the editor they are referenced as
 * `![alt](asset:<id>)`; the bytes are kept in `uploadedImages` as data URIs and
 * are packed into the saved .md file (see lib/document-file.ts).
 */
const ASSET_REGEX = /asset:([A-Za-z0-9_-]{4,64})/g
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024

export const assetUrl = (id: string) => `asset:${id}`
export const newAssetId = () => `img-${crypto.randomUUID().replace(/-/g, "").slice(0, 10)}`

/** Extracts all embedded-image ids referenced in the markdown text. */
export function extractFileIdsFromMarkdown(content: string): string[] {
  if (!content) return []
  return Array.from(new Set(Array.from(content.matchAll(ASSET_REGEX), (m) => m[1])))
}

/** Splits session images into those referenced by the markdown vs unused. */
export function syncImageReferences(content: string, images: UploadedImage[]) {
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
    reader.onerror = () => reject(reader.error ?? new Error("Could not read file"))
    reader.readAsDataURL(file)
  })
}

/** Reads an image file fully into memory (data URI) so it can be embedded in the document. */
export async function fileToUploadedImage(file: File): Promise<UploadedImage> {
  if (!file.type.startsWith("image/")) throw new Error("Only image files are supported.")
  if (file.size > MAX_IMAGE_BYTES) throw new Error("Image size must be less than 10MB.")
  return {
    fileId: newAssetId(),
    url: await readFileAsDataUrl(file),
    originalFileName: file.name || "pasted-image.png",
    size: file.size,
    contentType: file.type,
    uploadedAt: new Date().toISOString(),
  }
}

/** data: URLs can't be navigated to directly in a new tab, so go through a blob URL. */
export async function openImageInNewTab(dataUrl: string) {
  const blob = await (await fetch(dataUrl)).blob()
  window.open(URL.createObjectURL(blob), "_blank")
}
