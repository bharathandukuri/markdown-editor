import { describe, expect, it } from "vitest"
import {
  assetUrl,
  extractFileIdsFromMarkdown,
  fileToUploadedImage,
  newAssetId,
  syncImageReferences,
  type UploadedImage,
} from "@/components/markdown-toolbar"
import { parseDocument, serializeDocument } from "@/lib/document-file"
import { isLibraryFile } from "@/lib/notes-store"

const makeImage = (fileId: string, name = "diagram.png"): UploadedImage => ({
  fileId,
  url: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  originalFileName: name,
  size: 68,
  contentType: "image/png",
  uploadedAt: "2026-12-23T00:00:00.000Z",
})

describe("image-tracker", () => {
  it("builds asset URLs, unique IDs, and tracks referenced vs unused images", () => {
    const id1 = newAssetId()
    const id2 = newAssetId()
    expect(id1).toMatch(/^img-[a-z0-9]{10}$/)
    expect(id1).not.toBe(id2)
    expect(assetUrl(id1)).toBe(`asset:${id1}`)

    const md = `![one](${assetUrl(id1)}) and again ![dup](${assetUrl(id1)})`
    expect(extractFileIdsFromMarkdown(md)).toEqual([id1])

    const img1 = makeImage(id1, "one.png")
    const img2 = makeImage(id2, "two.png")
    const synced = syncImageReferences(md, [img1, img2])
    expect(synced.referencedCount).toBe(1)
    expect(synced.unusedCount).toBe(1)
    expect(synced.referencedImages).toEqual([img1])
    expect(synced.unusedImages).toEqual([img2])
  })

  it("validates image mime type and file size before reading", async () => {
    const txt = new File(["hello"], "note.txt", { type: "text/plain" })
    await expect(fileToUploadedImage(txt)).rejects.toThrow(
      "Only image files are supported."
    )

    const huge = new File([new Uint8Array(10 * 1024 * 1024 + 1)], "big.png", {
      type: "image/png",
    })
    await expect(fileToUploadedImage(huge)).rejects.toThrow(
      "Image size must be less than 10MB."
    )

    const valid = new File([new Uint8Array([137, 80, 78, 71])], "tiny.png", {
      type: "image/png",
    })
    const uploaded = await fileToUploadedImage(valid)
    expect(uploaded.fileId).toMatch(/^img-/)
    expect(uploaded.url).toMatch(/^data:image\/png;base64,/)
    expect(uploaded.originalFileName).toBe("tiny.png")
  })
})

describe("document-file", () => {
  it("serializes only referenced images into footer definitions and round-trips", () => {
    const used = makeImage("img-used1234", 'my "chart".png')
    const unused = makeImage("img-unused99", "unused.png")

    const serialized = serializeDocument({
      content: "# Doc\n\n![Chart](asset:img-used1234)\n",
      uploadedImages: [used, unused],
    })

    expect(serialized).toContain("![Chart][img-used1234]")
    expect(serialized).toContain("<!-- embedded-assets")
    expect(serialized).toContain("[img-used1234]: data:image/png;base64,")
    expect(serialized).toContain(`"my 'chart'.png"`)
    expect(serialized).not.toContain("img-unused99")

    const parsed = parseDocument(serialized)
    expect(parsed.content).toContain("![Chart](asset:img-used1234)")
    expect(parsed.content).not.toContain("<!-- embedded-assets")
    expect(parsed.uploadedImages).toHaveLength(1)
    expect(parsed.uploadedImages[0].fileId).toBe("img-used1234")
    expect(parsed.uploadedImages[0].originalFileName).toBe("my 'chart'.png")
  })

  it("extracts inline base64 data URIs into asset references on import", () => {
    const raw =
      "Hello\r\n\r\n![inline](data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==)\r\n"
    const parsed = parseDocument(raw)
    expect(parsed.uploadedImages).toHaveLength(1)
    const id = parsed.uploadedImages[0].fileId
    expect(parsed.content).toBe(`Hello\n\n![inline](asset:${id})\n`)
  })
})

describe("notes-store isLibraryFile", () => {
  it("validates exported library shape", () => {
    expect(
      isLibraryFile({ app: "offline-md-editor", version: 1, notes: [] })
    ).toBe(true)
    expect(isLibraryFile(null)).toBe(false)
    expect(isLibraryFile({ app: "other", notes: [] })).toBe(false)
    expect(isLibraryFile({ app: "offline-md-editor", notes: "bad" })).toBe(
      false
    )
  })
})
