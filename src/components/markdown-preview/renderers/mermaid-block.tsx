import * as React from "react"
import { AlertTriangle, Download, Maximize2 } from "lucide-react"
import { useTheme } from "@/components/theme-provider"
import { Button } from "@/components/ui/button"
import { CodeBlockCopyButton } from "@/components/ui/code-block"
import { cn } from "@/lib/utils"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { Spinner } from "@/components/ui/spinner"

// Mermaid renders one diagram at a time (it uses global config + a scratch DOM node).
let queue: Promise<unknown> = Promise.resolve()
let counter = 0

function renderDiagram(code: string, dark: boolean): Promise<string> {
  const job = queue.then(async () => {
    const { default: mermaid } = await import("mermaid")
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: "strict",
      suppressErrorRendering: true,
      theme: "base",
      fontFamily: '"Geist Variable", system-ui, sans-serif',
      themeVariables: dark
        ? { background: "#161a1f", primaryColor: "#12302d", primaryBorderColor: "#3fc7b8", primaryTextColor: "#e8ebef", secondaryColor: "#1e2329", tertiaryColor: "#161a1f", lineColor: "#8d97a5", textColor: "#e8ebef", noteBkgColor: "#2a2517", noteTextColor: "#f2e6b8", edgeLabelBackground: "#161a1f", fontSize: "14px" }
        : { background: "#ffffff", primaryColor: "#e4f3f2", primaryBorderColor: "#0b7a75", primaryTextColor: "#14181f", secondaryColor: "#eef1f4", tertiaryColor: "#ffffff", lineColor: "#667085", textColor: "#14181f", noteBkgColor: "#fff7d6", noteTextColor: "#4a3f0b", edgeLabelBackground: "#ffffff", fontSize: "14px" },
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

export function MermaidBlock({ code }: { code: string }) {
  const { isDark } = useTheme()
  const [svg, setSvg] = React.useState<string | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [open, setOpen] = React.useState(false)

  React.useEffect(() => {
    let alive = true
    // Debounce while typing, but render the first version immediately
    const t = setTimeout(() => {
      renderDiagram(code, isDark)
        .then((s) => alive && (setSvg(s), setError(null)))
        .catch((e) => alive && setError(String(e?.message ?? e).split("\n").slice(0, 4).join("\n")))
    }, svg ? 280 : 0)
    return () => {
      alive = false
      clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, isDark])

  const download = () => {
    if (!svg) return
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }))
    Object.assign(document.createElement("a"), { href: url, download: "diagram.svg" }).click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <div className="md-mermaid" data-mermaid data-not-typeset>
      {svg ? (
        <div className={cn("w-full", error && "opacity-40")} dangerouslySetInnerHTML={{ __html: svg }} />
      ) : !error ? (
        <Spinner className="my-6 size-5 text-muted-foreground" />
      ) : null}

      {error && (
        <div className="w-full rounded-md border border-destructive/40 bg-destructive/5 p-3 font-sans text-xs text-destructive">
          <div className="mb-1 flex items-center gap-1.5 font-semibold">
            <AlertTriangle className="size-3.5" /> Diagram has a syntax error
          </div>
          <pre className="font-mono text-[11px] whitespace-pre-wrap opacity-90">{error}</pre>
        </div>
      )}

      <div className="md-mermaid-tools">
        <CodeBlockCopyButton value={code} />
        {svg && (
          <Button variant="ghost" size="icon" className="size-6" aria-label="Expand diagram" onClick={() => setOpen(true)}>
            <Maximize2 className="size-3" />
          </Button>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[92vh] overflow-auto sm:max-w-[min(94vw,1100px)]">
          <DialogTitle className="flex items-center gap-2 text-sm">
            Diagram
            <Button variant="ghost" size="sm" className="h-6 gap-1 px-1.5 text-[11px]" onClick={download}>
              <Download className="size-3" /> SVG
            </Button>
          </DialogTitle>
          {svg && <div className="md-mermaid border-0 p-0 [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />}
        </DialogContent>
      </Dialog>
    </div>
  )
}
