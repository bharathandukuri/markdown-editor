import { describe, expect, it } from "vitest"
import {
  extractOutline,
  noteSnippet,
  noteTitle,
  relativeTime,
  slugifyFileName,
} from "@/lib/note-utils"

describe("note-utils", () => {
  describe("noteTitle", () => {
    it("extracts and strips markdown from the first non-empty line", () => {
      expect(noteTitle("# **Hello** [World](https://example.com)")).toBe(
        "Hello World"
      )
      expect(noteTitle("\n\n> [!TIP]\n> Body line")).toBe("[!TIP]")
    })

    it("skips fenced code blocks before finding a title", () => {
      const md = "```ts\nconst x = 1\n```\n## Real Heading"
      expect(noteTitle(md)).toBe("Real Heading")
    })

    it("returns Untitled when empty and caps long titles at 90 chars", () => {
      expect(noteTitle("   \n  ")).toBe("Untitled")
      const longTitle = "A".repeat(120)
      expect(noteTitle(longTitle)).toHaveLength(90)
    })
  })

  describe("noteSnippet", () => {
    it("returns body lines after the title when query is empty", () => {
      const md = "# Title\nFirst body line\nSecond body line"
      expect(noteSnippet(md)).toBe("First body line Second body line")
    })

    it("extracts a centered excerpt when a search query matches", () => {
      const prefix = "word ".repeat(15)
      const md = `# Title\n${prefix}targetPhrase suffix text`
      const snippet = noteSnippet(md, "targetphrase")
      expect(snippet).toContain("targetPhrase")
      expect(snippet.startsWith("…")).toBe(true)
    })
  })

  describe("extractOutline", () => {
    it("extracts headings with levels and 1-based lines while ignoring code fences", () => {
      const md = [
        "# Intro",
        "```md",
        "# Not a heading",
        "```",
        "~~~bash",
        "## Also not a heading",
        "~~~",
        "## Details ###",
        "### [Link](https://a.test) `Code`",
      ].join("\n")

      expect(extractOutline(md)).toEqual([
        { level: 1, text: "Intro", line: 1 },
        { level: 2, text: "Details", line: 8 },
        { level: 3, text: "Link Code", line: 9 },
      ])
    })
  })

  describe("relativeTime", () => {
    it("formats recent and older timestamps cleanly", () => {
      const now = Date.UTC(2026, 11, 23, 12, 0, 0)
      expect(relativeTime(now - 10_000, now)).toBe("Just now")
      expect(relativeTime(now - 5 * 60_000, now)).toBe("5m ago")
      expect(relativeTime(now - 3 * 3600_000, now)).toBe("3h ago")
      expect(relativeTime(now - 30 * 3600_000, now)).toBe("Yesterday")
      expect(relativeTime(now - 10 * 86400_000, now)).toMatch(/Dec/)
    })
  })

  describe("slugifyFileName", () => {
    it("slugifies titles and falls back to note.md", () => {
      expect(slugifyFileName("Hello, World! (v2)")).toBe("hello-world-v2.md")
      expect(slugifyFileName("!!!")).toBe("note.md")
    })
  })
})
