let queue: Promise<unknown> = Promise.resolve()
let counter = 0

export interface RenderMermaidOptions {
  code: string
  dark: boolean
  securityLevel?: "strict" | "loose" | "antiscript" | "sandbox"
  themeVariables?: Record<string, string>
}

export function renderMermaidDiagram({
  code,
  dark,
  securityLevel = "strict",
  themeVariables,
}: RenderMermaidOptions): Promise<string> {
  const job = queue.then(async () => {
    const { default: mermaid } = await import("mermaid")
    mermaid.initialize({
      startOnLoad: false,
      securityLevel,
      suppressErrorRendering: true,
      theme: "base",
      fontFamily: "var(--font-sans, system-ui, sans-serif)",
      themeVariables: {
        ...(dark
          ? {
              background: "#161a1f",
              primaryColor: "#1f2937",
              primaryBorderColor: "#52525b",
              primaryTextColor: "#f4f4f5",
              secondaryColor: "#27272a",
              tertiaryColor: "#18181b",
              lineColor: "#a1a1aa",
              textColor: "#f4f4f5",
              noteBkgColor: "#27272a",
              noteTextColor: "#e4e4e7",
              edgeLabelBackground: "#161a1f",
              fontSize: "14px",
            }
          : {
              background: "#ffffff",
              primaryColor: "#f4f4f5",
              primaryBorderColor: "#d4d4d8",
              primaryTextColor: "#18181b",
              secondaryColor: "#fafafa",
              tertiaryColor: "#ffffff",
              lineColor: "#71717a",
              textColor: "#18181b",
              noteBkgColor: "#f4f4f5",
              noteTextColor: "#27272a",
              edgeLabelBackground: "#ffffff",
              fontSize: "14px",
            }),
        ...themeVariables,
      },
    })

    const id = `mmd-${++counter}`
    try {
      return (await mermaid.render(id, code)).svg
    } finally {
      document.getElementById(id)?.remove()
      document.getElementById(`d${id}`)?.remove()
    }
  })

  queue = job.catch(() => undefined)
  return job
}

export function downloadSvgString(svg: string, filename = "diagram") {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }))
  const link = Object.assign(document.createElement("a"), {
    href: url,
    download: `${filename}.svg`,
  })
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
