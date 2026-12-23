import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import {
  LinkDialog,
  MarkdownStatusBar,
  MarkdownToolbar,
  type MarkdownEditorAdapter,
} from "@/components/markdown-toolbar"

function createMockAdapter(): MarkdownEditorAdapter {
  return {
    getValue: vi.fn(() => ""),
    getSelectedText: vi.fn(() => ""),
    insertText: vi.fn(),
    wrapSelection: vi.fn(),
    replaceCurrentLine: vi.fn(),
    undo: vi.fn(),
    redo: vi.fn(),
    canUndo: true,
    canRedo: true,
  }
}

describe("<MarkdownToolbar />", () => {
  it("renders toolbar presets, executes actions, and shows session images badge", () => {
    const adapter = createMockAdapter()
    const onOpenLink = vi.fn()
    const onOpenImage = vi.fn()
    const onOpenSessionImages = vi.fn()

    const { rerender } = render(
      <MarkdownToolbar
        adapter={adapter}
        toolbar="minimal"
        sessionImageCount={2}
        onOpenLinkDialog={onOpenLink}
        onOpenImageDialog={onOpenImage}
        onOpenSessionImagesDialog={onOpenSessionImages}
      />
    )

    expect(screen.getByRole("button", { name: "Bold" })).toBeInTheDocument()
    expect(
      screen.queryByRole("button", { name: "Heading 1" })
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: "Insert Link" })
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "Bold" }))
    expect(adapter.wrapSelection).toHaveBeenCalledWith("**", "**", "bold text")

    fireEvent.click(screen.getByRole("button", { name: "Insert Link" }))
    expect(onOpenLink).toHaveBeenCalledTimes(1)

    rerender(
      <MarkdownToolbar
        adapter={adapter}
        toolbar="all"
        sessionImageCount={3}
        onOpenLinkDialog={onOpenLink}
        onOpenImageDialog={onOpenImage}
        onOpenSessionImagesDialog={onOpenSessionImages}
      />
    )

    const sessionBtn = screen.getByRole("button", { name: "Session Images" })
    expect(sessionBtn).toHaveTextContent("3")
    fireEvent.click(sessionBtn)
    expect(onOpenSessionImages).toHaveBeenCalledTimes(1)

    rerender(<MarkdownToolbar adapter={adapter} toolbar={false} />)
    expect(screen.queryByRole("button", { name: "Bold" })).toBeNull()
  })
})

describe("<LinkDialog />", () => {
  it("validates empty URLs inline and submits escaped markdown links", () => {
    const onSubmit = vi.fn()
    const onOpenChange = vi.fn()

    render(
      <LinkDialog
        open
        onOpenChange={onOpenChange}
        onSubmit={onSubmit}
        initialText="Docs [v2]"
      />
    )

    fireEvent.click(screen.getByRole("button", { name: "Insert Link" }))
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Please enter a valid URL."
    )
    expect(onSubmit).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText(/URL/i), {
      target: { value: "https://example.com" },
    })
    fireEvent.change(screen.getByLabelText(/Tooltip/i), {
      target: { value: "Open docs" },
    })
    fireEvent.click(screen.getByRole("button", { name: "Insert Link" }))

    expect(onSubmit).toHaveBeenCalledWith(
      '[Docs \\[v2\\]](https://example.com "Open docs")'
    )
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})

describe("<MarkdownStatusBar />", () => {
  it("shows counts and unused/in-use image badges", () => {
    const onOpenSessionImages = vi.fn()
    const { rerender } = render(
      <MarkdownStatusBar
        stats={{
          lines: 10,
          words: 42,
          chars: 210,
          referencedCount: 1,
          unusedCount: 1,
          totalImages: 2,
        }}
        onOpenSessionImages={onOpenSessionImages}
      />
    )

    expect(screen.getByText("10 lines")).toBeInTheDocument()
    expect(screen.getByText("42 words")).toBeInTheDocument()
    expect(screen.getByText("210 chars")).toBeInTheDocument()
    expect(screen.getByText("1 unused")).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: /2 images/i }))
    expect(onOpenSessionImages).toHaveBeenCalledTimes(1)

    rerender(
      <MarkdownStatusBar
        stats={{
          lines: 10,
          words: 42,
          chars: 210,
          referencedCount: 2,
          unusedCount: 0,
          totalImages: 2,
        }}
      />
    )
    expect(screen.getByText("all in use")).toBeInTheDocument()
  })
})
