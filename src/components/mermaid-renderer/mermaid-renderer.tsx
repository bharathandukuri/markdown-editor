import * as React from "react"
import {
  AlertTriangle,
  CheckIcon,
  CopyIcon,
  Download,
  Maximize2,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { useDomDark } from "@/hooks/use-dom-dark"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog"
import { Spinner } from "@/components/ui/spinner"
import { downloadSvgString, renderMermaidDiagram } from "./mermaid-utils"
import type { MermaidRendererProps } from "./types"

export function MermaidRenderer({
  code,
  theme = "auto",
  themeVariables,
  securityLevel = "strict",
  debounceMs = 280,
  allowCopy = true,
  allowExpand = true,
  allowDownload = true,
  downloadName = "diagram",
  renderError,
  renderTools,
  emptyFallback = "No diagram source provided.",
  onCopy,
  onRender,
  onError,
  className,
  classNames,
}: MermaidRendererProps) {
  const isDark = useDomDark(theme)
  const [svg, setSvg] = React.useState<string | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [open, setOpen] = React.useState(false)
  const [copied, setCopied] = React.useState(false)

  const onRenderRef = React.useRef(onRender)
  const onErrorRef = React.useRef(onError)

  React.useEffect(() => {
    onRenderRef.current = onRender
    onErrorRef.current = onError
  }, [onRender, onError])

  React.useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 1800)
    return () => clearTimeout(timer)
  }, [copied])

  React.useEffect(() => {
    if (!code.trim()) {
      return
    }
    let alive = true
    const timer = setTimeout(
      () => {
        renderMermaidDiagram({
          code,
          dark: isDark,
          securityLevel,
          themeVariables,
        })
          .then((rendered) => {
            if (!alive) return
            setSvg(rendered)
            setError(null)
            onRenderRef.current?.(rendered)
          })
          .catch((err: unknown) => {
            if (!alive) return
            const e = err instanceof Error ? err : new Error(String(err))
            const msg = e.message.split("\n").slice(0, 4).join("\n")
            setError(msg)
            onErrorRef.current?.(e)
          })
      },
      svg ? debounceMs : 0
    )

    return () => {
      alive = false
      clearTimeout(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, isDark, securityLevel, debounceMs, themeVariables])

  const handleCopy = () => {
    navigator.clipboard
      ?.writeText(code)
      .then(() => {
        setCopied(true)
        onCopy?.(code)
      })
      .catch(() => {})
  }

  if (!code.trim()) {
    return (
      <div
        data-slot="mermaid-renderer"
        className={cn(
          "flex min-h-24 items-center justify-center text-xs text-muted-foreground",
          className,
          classNames?.root
        )}
      >
        {emptyFallback}
      </div>
    )
  }

  return (
    <div
      data-slot="mermaid-renderer"
      data-not-typeset
      className={cn("group", className, classNames?.root)}
    >
      {svg ? (
        <div
          data-slot="mermaid-diagram"
          className={cn(
            "w-full overflow-x-auto",
            error && "opacity-40",
            classNames?.diagram
          )}
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      ) : !error ? (
        <Spinner className="my-6 size-5 text-muted-foreground" />
      ) : null}

      {error &&
        (renderError ? (
          renderError(error)
        ) : (
          <div
            data-slot="mermaid-error"
            className={cn(
              "w-full rounded-md border border-destructive/40 bg-destructive/5 p-3 font-sans text-xs text-destructive",
              classNames?.error
            )}
          >
            <div className="mb-1 flex items-center gap-1.5 font-semibold">
              <AlertTriangle className="size-3.5" />
              <span>Diagram syntax error</span>
            </div>
            <pre className="font-mono text-[11px] whitespace-pre-wrap opacity-90">
              {error}
            </pre>
          </div>
        ))}

      {(allowCopy || allowExpand || renderTools) && (
        <div
          data-slot="mermaid-tools"
          className={cn(classNames?.tools)}
        >
          {allowCopy && (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label={copied ? "Copied Mermaid source" : "Copy Mermaid source"}
              onClick={handleCopy}
              className="bg-background/80 ring-1 ring-border/70"
            >
              {copied ? <CheckIcon /> : <CopyIcon />}
            </Button>
          )}
          {allowExpand && svg && (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label="Expand diagram"
              onClick={() => setOpen(true)}
              className="bg-background/80 ring-1 ring-border/70"
            >
              <Maximize2 />
            </Button>
          )}
          {renderTools?.({ code, svg })}
        </div>
      )}

      {allowExpand && (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent
            className={cn(
              "max-h-[92vh] overflow-auto sm:max-w-[min(94vw,1100px)]",
              classNames?.dialog
            )}
          >
            <DialogTitle className="flex items-center gap-2 text-sm">
              <span>Diagram</span>
              {allowDownload && svg && (
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  className="gap-1"
                  onClick={() => downloadSvgString(svg, downloadName)}
                >
                  <Download className="size-3" />
                  <span>SVG</span>
                </Button>
              )}
            </DialogTitle>
            {svg && (
              <div
                className="flex w-full justify-center overflow-auto py-2 [&_svg]:max-w-full [&_svg]:h-auto"
                dangerouslySetInnerHTML={{ __html: svg }}
              />
            )}
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}
