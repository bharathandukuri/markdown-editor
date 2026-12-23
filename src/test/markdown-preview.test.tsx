import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import {
  MarkdownPreview,
  defaultSanitizeSchema,
  rehypeAlerts,
  toggleTaskAtLine,
} from "@/components/markdown-preview"

describe("markdown-preview helpers & plugins", () => {
  it("toggles task checkboxes at 1-based line numbers", () => {
    const md = "- [ ] First\n- [x] Second"
    expect(toggleTaskAtLine(md, 1)).toBe("- [x] First\n- [x] Second")
    expect(toggleTaskAtLine(md, 2)).toBe("- [ ] First\n- [ ] Second")
    expect(toggleTaskAtLine(md, 99)).toBe(md)
  })

  it("converts supported callout directives and leaves unknown ones alone", () => {
    const tree = {
      type: "root" as const,
      children: [
        {
          type: "element" as const,
          tagName: "blockquote",
          properties: {},
          children: [
            {
              type: "element" as const,
              tagName: "p",
              properties: {},
              children: [{ type: "text" as const, value: "[!TIP] Pro tip\nBody" }],
            },
          ],
        },
        {
          type: "element" as const,
          tagName: "blockquote",
          properties: {},
          children: [
            {
              type: "element" as const,
              tagName: "p",
              properties: {},
              children: [{ type: "text" as const, value: "[!UNKNOWN] Normal quote" }],
            },
          ],
        },
      ],
    }

    rehypeAlerts()(tree)
    expect(tree.children[0].properties).toMatchObject({
      dataAlert: "tip",
      dataTitle: "Pro tip",
    })
    expect(tree.children[1].properties).toEqual({})
  })

  it("allows asset/data image protocols and preserves headings/anchors", () => {
    expect(defaultSanitizeSchema.clobberPrefix).toBe("")
    expect(defaultSanitizeSchema.protocols?.src).toContain("asset")
    expect(defaultSanitizeSchema.protocols?.src).toContain("data")
  })
})

describe("<MarkdownPreview />", () => {
  it("renders empty state when content is blank", () => {
    render(<MarkdownPreview content="   " emptyMessage="Nothing here" />)
    expect(screen.getByText("Nothing here")).toBeInTheDocument()
  })

  it("renders headings, callouts, tables, interactive checkboxes, images, and sanitizes scripts", () => {
    const onToggleTask = vi.fn()
    const md = [
      "# Hello Preview",
      "",
      "> [!WARNING] Watch out",
      "> Careful here.",
      "",
      "- [ ] Clickable task",
      "",
      "| Col | Val |",
      "| --- | --- |",
      "| A   | B   |",
      "",
      "![Sample](asset:img-1234)",
      "![Missing](asset:img-missing)",
      "",
      "<script>window.__xss = true</script>",
    ].join("\n")

    const { container } = render(
      <MarkdownPreview
        content={md}
        font="serif"
        images={[
          {
            fileId: "img-1234",
            url: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
          },
        ]}
        onToggleTask={onToggleTask}
      />
    )

    expect(
      screen.getByRole("heading", { name: "Hello Preview" })
    ).toBeInTheDocument()

    const callout = container.querySelector('[data-slot="markdown-callout"]')
    expect(callout).toHaveAttribute("data-alert", "warning")
    expect(screen.getByText("Watch out")).toBeInTheDocument()
    expect(screen.getByText("Careful here.")).toBeInTheDocument()

    const checkbox = screen.getByRole("checkbox")
    fireEvent.click(checkbox)
    expect(onToggleTask).toHaveBeenCalledWith(6)

    expect(screen.getByRole("table")).toBeInTheDocument()
    expect(screen.getByAltText("Sample")).toHaveAttribute(
      "src",
      expect.stringMatching(/^data:image\/png;base64,/)
    )
    expect(screen.getByText("Missing embedded image: Missing")).toBeInTheDocument()
    expect(container.querySelector("script")).toBeNull()
    expect(container.querySelector('[data-font="serif"]')).toBeInTheDocument()
  })
})
