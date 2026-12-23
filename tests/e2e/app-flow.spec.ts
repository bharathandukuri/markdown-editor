import fs from "node:fs/promises"
import zlib from "node:zlib"
import { expect, test, type Page } from "@playwright/test"

function createSamplePngBuffer(width = 20, height = 20): Buffer {
  const crcTable = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
    crcTable[n] = c >>> 0
  }
  const crc32 = (buf: Buffer) => {
    let c = 0xffffffff
    for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8)
    return (c ^ 0xffffffff) >>> 0
  }
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4)
    len.writeUInt32BE(data.length, 0)
    const typeBuf = Buffer.from(type, "ascii")
    const crcBuf = Buffer.alloc(4)
    crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0)
    return Buffer.concat([len, typeBuf, data, crcBuf])
  }

  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 2 // RGB
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0

  const row = Buffer.alloc(1 + width * 3)
  row[0] = 0
  for (let x = 0; x < width; x++) {
    row[1 + x * 3] = 20
    row[2 + x * 3] = 140
    row[3 + x * 3] = 130
  }
  const raw = Buffer.concat(Array.from({ length: height }, () => row))
  const idat = zlib.deflateSync(raw)

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ])
}

async function waitForEditorReady(page: Page) {
  await expect(page.locator(".cm-content")).toBeVisible()
  await expect(page.locator('[data-slot="markdown-preview"]')).toBeVisible()
}

test.describe("Offline Markdown Editor - Full Application Flow", () => {
  test.beforeEach(async ({ page }) => {
    // Use blob download fallback instead of native OS File System Access pickers
    await page.addInitScript(() => {
      delete (window as unknown as Record<string, unknown>).showOpenFilePicker
      delete (window as unknown as Record<string, unknown>).showSaveFilePicker
    })
  })

  test("renders welcome note with KaTeX, callouts, Shiki code block, Mermaid, and interactive checkboxes", async ({
    page,
  }) => {
    const errors: string[] = []
    page.on("pageerror", (e) => errors.push(e.message))
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text())
    })

    await page.goto("/")
    await waitForEditorReady(page)

    const preview = page.locator('[data-slot="markdown-preview"]')
    await expect(
      preview.getByRole("heading", { name: "Welcome to your notes" })
    ).toBeVisible()
    await expect(preview.locator(".katex").first()).toBeVisible()
    await expect(
      preview.locator('[data-slot="markdown-callout"]').first()
    ).toBeVisible()
    await expect(preview.locator('[data-slot="code-block"]')).toBeVisible()
    await expect(preview.locator("table")).toBeVisible()
    await expect(
      preview.locator('[data-slot="mermaid-diagram"] svg')
    ).toBeVisible({ timeout: 15_000 })

    // Toggle an unchecked checkbox in preview and confirm editor text updates
    const uncheckedBox = preview
      .locator('button[role="checkbox"][aria-checked="false"]')
      .first()
    await uncheckedBox.click()
    await expect(page.locator(".cm-content")).toContainText(
      "- [x] Click a checkbox in the preview to tick it off"
    )

    expect(errors).toEqual([])
  })

  test("supports creating notes, formatting toolbar, list continuation, sidebar outline/search/pin/delete+undo, and persistence", async ({
    page,
  }) => {
    await page.goto("/")
    await waitForEditorReady(page)

    // Create a new note
    await page.getByRole("button", { name: /New/i }).click()
    const cm = page.locator(".cm-content")
    await cm.click()
    await page.keyboard.type("# Project Plan")
    await page.keyboard.press("Enter")
    await page.keyboard.press("Enter")
    await page.keyboard.type("- First item")
    await page.keyboard.press("Enter")
    await page.keyboard.type("Second item")
    await page.keyboard.press("Enter")
    await page.keyboard.press("Enter")

    // Use toolbar Bold button (leaves "bold text" selected on the active cursor line)
    await page.getByRole("button", { name: "Bold" }).click()

    const selectionBg = page.locator(".cm-selectionBackground").first()
    await expect(selectionBg).toBeVisible()
    const colors = await page.evaluate(() => {
      const sel = document.querySelector(".cm-selectionBackground")
      const line = document.querySelector(".cm-activeLine")
      return {
        selection: sel ? getComputedStyle(sel).backgroundColor : "",
        activeLine: line ? getComputedStyle(line).backgroundColor : "",
      }
    })
    expect(colors.selection).not.toBe("")
    expect(colors.activeLine).toMatch(/^rgba\(/)
    expect(colors.selection).not.toBe(colors.activeLine)

    const preview = page.locator('[data-slot="markdown-preview"]')
    await expect(
      preview.getByRole("heading", { name: "Project Plan" })
    ).toBeVisible()
    await expect(preview.getByText("First item")).toBeVisible()
    await expect(preview.getByText("Second item")).toBeVisible()
    await expect(preview.locator("strong")).toHaveText("bold text")

    // Status bar reflects live counts
    const statusBar = page.locator('[data-slot="markdown-status-bar"]')
    await expect(statusBar).toContainText(/\d+ lines/)
    await expect(statusBar).toContainText(/\d+ words/)

    // Sidebar search filters and clears
    const searchInput = page.getByLabel("Search notes")
    await searchInput.fill("Project Plan")
    await expect(
      page.locator("aside").getByText("Project Plan")
    ).toBeVisible()
    await expect(
      page.locator("aside").getByText("Welcome to your notes")
    ).toHaveCount(0)
    await page.getByRole("button", { name: "Clear search" }).click()
    await expect(
      page.locator("aside").getByText("Welcome to your notes")
    ).toBeVisible()

    // Pin note
    const noteCard = page.locator("aside [data-active='true']")
    await noteCard.hover()
    await noteCard.getByRole("button", { name: "Pin note" }).click()
    await expect(page.locator("aside").getByText("Pinned")).toBeVisible()

    // Outline tab lists heading and jumps
    await page.getByRole("button", { name: /Outline/i }).click()
    const outlineBtn = page
      .locator("aside nav")
      .getByRole("button", { name: /Project Plan/i })
    await expect(outlineBtn).toBeVisible()
    await outlineBtn.click()
    await page.getByRole("button", { name: /Notes/i }).click()

    // Wait for debounced IndexedDB save ("Saved") before reload
    await expect(page.locator("header").getByText("Saved")).toBeVisible({
      timeout: 5_000,
    })

    // Reload and verify note & pin persisted
    await page.reload()
    await waitForEditorReady(page)
    await expect(page.locator("aside").getByText("Pinned")).toBeVisible()
    await expect(
      page.locator('[data-slot="markdown-preview"]').getByRole("heading", {
        name: "Project Plan",
      })
    ).toBeVisible()

    // Delete note and restore via Undo toast
    const activeCard = page.locator("aside [data-active='true']")
    await activeCard.hover()
    await activeCard.getByRole("button", { name: "Delete note" }).click()
    await expect(page.getByText("Note deleted")).toBeVisible()
    await page.getByRole("button", { name: "Undo" }).last().click()
    await expect(
      page.locator("aside").getByText("Project Plan")
    ).toBeVisible()
  })

  test("handles view modes, sidebar toggle, focus mode, and command palette", async ({
    page,
  }) => {
    await page.goto("/")
    await waitForEditorReady(page)

    // Switch Editor -> Preview -> Split
    await page.getByRole("button", { name: "Editor view" }).click()
    await expect(page.locator(".cm-content")).toBeVisible()
    await expect(
      page.locator('[data-slot="markdown-preview"]')
    ).toHaveCount(0)

    await page.getByRole("button", { name: "Preview view" }).click()
    await expect(page.locator('[data-slot="markdown-preview"]')).toBeVisible()
    await expect(page.locator(".cm-content")).toHaveCount(0)

    await page.getByRole("button", { name: "Split view" }).click()
    await waitForEditorReady(page)

    // Toggle sidebar
    await page.getByRole("button", { name: "Hide sidebar" }).click()
    await expect(page.locator("aside")).toHaveCount(0)
    await page.getByRole("button", { name: "Show sidebar" }).click()
    await expect(page.locator("aside")).toBeVisible()

    // Focus mode + Esc exit
    await page.getByRole("button", { name: "Focus mode" }).click()
    await expect(page.locator("header")).toHaveCount(0)
    await page.keyboard.press("Escape")
    await expect(page.locator("header")).toBeVisible()

    // Command palette: switch to New note command
    await page.getByRole("button", { name: /Search/i }).click()
    const paletteInput = page.getByPlaceholder("Search notes or run a command…")
    await expect(paletteInput).toBeVisible()
    await paletteInput.fill("New note")
    await page.getByRole("option", { name: /New note/i }).click()
    await expect(page.locator("header h2")).toHaveText("Untitled")
  })

  test("inserts links, crops & embeds images via ImageEditorDialog, manages Session Images, and opens lightbox", async ({
    page,
  }) => {
    await page.goto("/")
    await waitForEditorReady(page)

    await page.getByRole("button", { name: /New/i }).click()

    // LinkDialog validation & submit
    await page.getByRole("button", { name: "Insert Link" }).click()
    await page.getByRole("button", { name: "Insert Link" }).last().click()
    await expect(page.getByRole("alert")).toHaveText(
      "Please enter a valid URL."
    )
    await page.getByLabel(/URL/i).fill("https://example.com/docs")
    await page.getByLabel(/Text to Display/i).fill("Example Docs")
    await page.getByRole("button", { name: "Insert Link" }).last().click()

    const preview = page.locator('[data-slot="markdown-preview"]')
    await expect(
      preview.getByRole("link", { name: "Example Docs" })
    ).toHaveAttribute("href", "https://example.com/docs")

    // ImageEditorDialog upload, crop preset, rotate, alt text & insert
    await page.getByRole("button", { name: "Insert or Edit Image" }).click()
    const dialog = page.getByRole("dialog")
    await expect(dialog).toBeVisible()

    const fileInput = dialog.locator('input[type="file"]')
    await fileInput.setInputFiles({
      name: "sample-chart.png",
      mimeType: "image/png",
      buffer: createSamplePngBuffer(24, 24),
    })

    await expect(dialog.getByText("24 × 24px").first()).toBeVisible()
    await dialog.getByRole("button", { name: "1:1" }).click()
    await dialog.getByRole("button", { name: /Rotate/i }).click()
    await dialog.getByLabel("Alt Text").fill("Sample Diagram")
    await dialog.getByRole("button", { name: "Apply & Insert Image" }).click()

    await expect(dialog).toHaveCount(0)
    await expect(page.locator(".cm-content")).toContainText(
      /!\[Sample Diagram\]\(asset:img-/
    )

    // Preview image renders and opens lightbox when clicked
    const previewImgBtn = preview.getByRole("button", {
      name: "View full-size image: Sample Diagram",
    })
    await expect(previewImgBtn).toBeVisible()
    await previewImgBtn.click()
    await expect(
      page.getByRole("dialog").getByAltText("Sample Diagram")
    ).toBeVisible()
    await page.keyboard.press("Escape")

    // Status bar & toolbar Session Images badge
    await expect(
      page.locator('[data-slot="markdown-status-bar"]')
    ).toContainText("1 images")
    await expect(
      page.locator('[data-slot="markdown-status-bar"]')
    ).toContainText("all in use")

    const sessionBtn = page.getByRole("button", { name: "Session Images" })
    await expect(sessionBtn).toContainText("1")
    await sessionBtn.click()

    const sessionDialog = page.getByRole("dialog")
    await expect(sessionDialog.getByText("In Use")).toBeVisible()
    await sessionDialog
      .locator('[data-slot="dialog-footer"]')
      .getByRole("button", { name: "Close" })
      .click()

    // Clear editor content -> image becomes unused -> purge unused
    const cm = page.locator(".cm-content")
    await cm.click()
    await page.keyboard.press("Control+a")
    await page.keyboard.press("Backspace")

    await expect(
      page.locator('[data-slot="markdown-status-bar"]')
    ).toContainText("1 unused")
    await sessionBtn.click()
    await expect(
      sessionDialog.getByText("Unused", { exact: true })
    ).toBeVisible()
    await sessionDialog
      .getByRole("button", { name: /Purge Unused \(1\)/i })
      .click()
    await expect(
      sessionDialog.getByText("No images tracked in this session yet.")
    ).toBeVisible()
  })

  test("persists settings & theme changes and supports .md export/import, library export/import, and print", async ({
    page,
  }) => {
    await page.goto("/")
    await waitForEditorReady(page)

    // Settings: switch Theme -> Dark and Reading font -> Serif
    await page.getByRole("button", { name: "Settings" }).click()
    const settingsDialog = page.getByRole("dialog")
    await settingsDialog.getByRole("button", { name: "Dark" }).click()
    await expect(page.locator("html")).toHaveClass(/dark/)

    await settingsDialog.getByRole("button", { name: "Serif" }).click()
    await expect(
      page.locator('[data-slot="markdown-preview"] [data-font="serif"]')
    ).toBeVisible()

    // Export library JSON
    const [libDownload] = await Promise.all([
      page.waitForEvent("download"),
      settingsDialog.getByRole("button", { name: "Export library" }).click(),
    ])
    expect(libDownload.suggestedFilename()).toMatch(
      /^notes-library-\d{4}-\d{2}-\d{2}\.json$/
    )
    const libPath = await libDownload.path()
    const libJson = JSON.parse(await fs.readFile(libPath!, "utf8"))
    expect(libJson.app).toBe("offline-md-editor")
    expect(libJson.notes.length).toBeGreaterThanOrEqual(1)

    await page.keyboard.press("Escape")

    // Reload and verify Dark + Serif persisted
    await page.reload()
    await waitForEditorReady(page)
    await expect(page.locator("html")).toHaveClass(/dark/)
    await expect(
      page.locator('[data-slot="markdown-preview"] [data-font="serif"]')
    ).toBeVisible()

    // Save as .md download
    await page.getByRole("button", { name: "Save" }).click()
    const [mdDownload] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("menuitem", { name: /Save as \.md/i }).click(),
    ])
    expect(mdDownload.suggestedFilename()).toBe("welcome-to-your-notes.md")
    const mdPath = await mdDownload.path()
    const mdContents = await fs.readFile(mdPath!, "utf8")
    expect(mdContents).toContain("# Welcome to your notes")

    // Import .md file with inline base64 image via hidden input
    const mdInput = page.locator(
      'input[type="file"][accept*=".md"]'
    )
    const sampleB64 = createSamplePngBuffer(8, 8).toString("base64")
    await mdInput.setInputFiles({
      name: "imported-note.md",
      mimeType: "text/markdown",
      buffer: Buffer.from(
        `# Imported Note\n\n![Imported Pic](data:image/png;base64,${sampleB64})\n`,
        "utf8"
      ),
    })
    await expect(
      page
        .locator('[data-slot="markdown-preview"]')
        .getByRole("heading", { name: "Imported Note" })
    ).toBeVisible()
    await expect(
      page.locator('[data-slot="markdown-preview"]').getByAltText("Imported Pic")
    ).toBeVisible()

    // Save as PDF triggers window.print() cleanly
    await page.evaluate(() => {
      ;(window as unknown as { __printed?: boolean }).__printed = false
      window.print = () => {
        ;(window as unknown as { __printed?: boolean }).__printed = true
        window.dispatchEvent(new Event("afterprint"))
      }
    })
    await page.getByRole("button", { name: "Save" }).click()
    await page.getByRole("menuitem", { name: /Save as PDF/i }).click()
    await expect
      .poll(() =>
        page.evaluate(
          () => (window as unknown as { __printed?: boolean }).__printed
        )
      )
      .toBe(true)
  })
})
