import type { MarkdownEditorValue } from "@/components/markdown-editor"
import {
  newAssetId,
  syncImageReferences,
  type UploadedImage,
} from "@/components/markdown-toolbar"

/**
 * One self-contained .md file:
 *   - body uses standard reference-style images:   ![alt][img-1a2b3c4d5e]
 *   - footer holds the bytes as definitions:       [img-1a2b3c4d5e]: data:image/png;base64,... "name.png"
 * Any Markdown viewer that supports data URIs will still render it; this editor
 * unpacks the footer back into short `asset:` references so the text stays readable.
 */
const MARKER = "<!-- embedded-assets (managed by the offline editor) -->"
const DEF_RE = /^\[([A-Za-z0-9_-]+)\]:\s*(data:image\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]+)(?:\s+"([^"]*)")?\s*$/gim
const INLINE_DATA_RE = /(!\[[^\]]*\])\((data:image\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]+)\)/g

const mimeOf = (url: string) => /^data:([^;]+);/.exec(url)?.[1] ?? "image/png"
const bytesOf = (url: string) => Math.floor(((url.length - url.indexOf(",") - 1) * 3) / 4)

export function serializeDocument(value: MarkdownEditorValue): string {
  const used = syncImageReferences(value.content, value.uploadedImages).referencedImages
  const ids = new Set(used.map((i) => i.fileId))
  const body = value.content.replace(/\]\(asset:([A-Za-z0-9_-]+)\)/g, (m, id) => (ids.has(id) ? `][${id}]` : m))
  if (used.length === 0) return body
  const defs = used
    .map((i) => `[${i.fileId}]: ${i.url} "${i.originalFileName.replace(/"/g, "'")}"`)
    .join("\n")
  return `${body.replace(/\s+$/, "")}\n\n${MARKER}\n${defs}\n`
}

export function parseDocument(raw: string): MarkdownEditorValue {
  let text = raw.replace(/\r\n/g, "\n")
  const images: UploadedImage[] = []
  const add = (id: string, url: string, name?: string) =>
    images.push({
      fileId: id,
      url,
      originalFileName: name || id,
      size: bytesOf(url),
      contentType: mimeOf(url),
      uploadedAt: new Date().toISOString(),
    })

  const at = text.lastIndexOf(MARKER)
  if (at >= 0) {
    const footer = text.slice(at + MARKER.length)
    text = text.slice(0, at).replace(/\s+$/, "") + "\n"
    for (const m of footer.matchAll(DEF_RE)) add(m[1], m[2], m[3])
  }

  const known = new Set(images.map((i) => i.fileId))
  text = text.replace(/(!\[[^\]]*\])\[([A-Za-z0-9_-]+)\]/g, (m, alt, id) =>
    known.has(id) ? `${alt}(asset:${id})` : m
  )
  // Files from other tools with inline base64 images: pull them out so the editor stays fast.
  text = text.replace(INLINE_DATA_RE, (_m, alt, url) => {
    const id = newAssetId()
    add(id, url)
    return `${alt}(asset:${id})`
  })
  return { content: text, uploadedImages: images }
}
