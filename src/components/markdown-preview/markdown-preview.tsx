import * as React from "react"
import ReactMarkdown, {
  defaultUrlTransform,
  type Components,
} from "react-markdown"
import remarkGfm from "remark-gfm"
import remarkMath from "remark-math"
import rehypeKatex from "rehype-katex"
import rehypeRaw from "rehype-raw"
import rehypeSanitize from "rehype-sanitize"
import rehypeSlug from "rehype-slug"
import "katex/dist/katex.min.css"
import { Check } from "lucide-react"
import { cn } from "@/lib/utils"
import { HighlightedCodeBlock } from "@/components/code-block"
import { MermaidRenderer } from "@/components/mermaid-renderer"
import {
  ALERT_TYPES,
  defaultSanitizeSchema,
  hastText,
  rehypeAlerts,
  rehypeBlockLines,
} from "./plugins"
import type { MarkdownPreviewProps } from "./types"
import { CalloutBlock, DEFAULT_CALLOUTS } from "./renderers/callout-block"
import {
  ImageAssetsContext,
  TaskLineContext,
  TaskToggleContext,
} from "./renderers/contexts"
import { ImageRenderer } from "./renderers/image-renderer"

export function toggleTaskAtLine(content: string, line: number): string {
  const lines = content.split("\n")
  const idx = line - 1
  if (idx < 0 || idx >= lines.length) return content
  lines[idx] = lines[idx].replace(
    /^(\s*[-*+]\s+\[)([ xX])(\]\s*)/,
    (_, pre: string, state: string, post: string) =>
      `${pre}${state === " " ? "x" : " "}${post}`
  )
  return lines.join("\n")
}

function TaskInput({ type, checked }: React.ComponentProps<"input">) {
  const line = React.useContext(TaskLineContext)
  const toggle = React.useContext(TaskToggleContext)
  if (type !== "checkbox") {
    return <input type={type} checked={checked} disabled readOnly />
  }
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={!!checked}
      className="task-check"
      disabled={!toggle || line === undefined}
      onClick={() => line !== undefined && toggle?.(line)}
    >
      {checked && <Check strokeWidth={3} />}
    </button>
  )
}

const urlTransform = (url: string) =>
  url.startsWith("asset:") || url.startsWith("data:image/")
    ? url
    : defaultUrlTransform(url)

export function MarkdownPreview({
  content,
  images,
  resolveAssetUrl,
  emptyMessage = "Nothing to preview yet.",
  font = "sans",
  typeset = true,
  typesetClassName = "typeset-docs max-w-[37em]",
  compact = false,
  showCodeLineNumbers = true,
  wrapCode = false,
  enableMath = true,
  allowRawHtml = true,
  sanitizeSchema = defaultSanitizeSchema,
  enableMermaid = true,
  renderMermaid,
  renderCodeBlock,
  callouts,
  onToggleTask,
  components: customComponents,
  scrollRef,
  onScroll,
  className,
  proseClassName,
  contentClassName,
}: MarkdownPreviewProps) {
  const assetsContextValue = React.useMemo(
    () => ({
      assets: Object.fromEntries((images ?? []).map((i) => [i.fileId, i.url])),
      resolveAssetUrl,
    }),
    [images, resolveAssetUrl]
  )
  const proseRef = React.useRef<HTMLDivElement>(null)

  const remarkPlugins = React.useMemo(
    () => (enableMath ? [remarkGfm, remarkMath] : [remarkGfm]),
    [enableMath]
  )

  const allowedAlerts = React.useMemo(
    () =>
      callouts
        ? Array.from(
            new Set([...Object.keys(DEFAULT_CALLOUTS), ...Object.keys(callouts)])
          )
        : ALERT_TYPES,
    [callouts]
  )

  const rehypePlugins = React.useMemo(() => {
    const plugins: NonNullable<
      React.ComponentProps<typeof ReactMarkdown>["rehypePlugins"]
    > = []
    if (allowRawHtml) plugins.push(rehypeRaw)
    plugins.push([rehypeSanitize, sanitizeSchema])
    plugins.push(rehypeSlug)
    plugins.push(() => rehypeAlerts(allowedAlerts))
    plugins.push(rehypeBlockLines)
    if (enableMath) {
      plugins.push([rehypeKatex, { throwOnError: false, strict: "ignore" }])
    }
    return plugins
  }, [allowRawHtml, sanitizeSchema, allowedAlerts, enableMath])

  const mergedComponents = React.useMemo<Components>(
    () => ({
      pre({ node, children }) {
        const codeEl = node?.children.find(
          (c) => c.type === "element" && c.tagName === "code"
        )
        if (!codeEl || codeEl.type !== "element") return <pre>{children}</pre>
        const classes =
          (codeEl.properties?.className as string[] | undefined) ?? []
        const language = classes
          .find((c) => c.startsWith("language-"))
          ?.slice(9)
        const code = hastText(codeEl).replace(/\n$/, "")

        if (enableMermaid && language === "mermaid") {
          return renderMermaid ? (
            <>{renderMermaid(code)}</>
          ) : (
            <MermaidRenderer code={code} />
          )
        }

        if (renderCodeBlock) {
          return <>{renderCodeBlock({ code, language })}</>
        }

        return (
          <HighlightedCodeBlock
            code={code}
            language={language}
            lineNumbers={showCodeLineNumbers}
            wrap={wrapCode}
          />
        )
      },
      a({ href, children, node: _n, ...props }) {
        const external = !!href && /^https?:/i.test(href)
        return (
          <a
            href={href}
            {...props}
            {...(external
              ? { target: "_blank", rel: "noopener noreferrer" }
              : {})}
          >
            {children}
          </a>
        )
      },
      blockquote({ node, children }) {
        return (
          <CalloutBlock
            type={node?.properties?.dataAlert as string | undefined}
            title={node?.properties?.dataTitle as string | undefined}
            callouts={callouts}
          >
            {children}
          </CalloutBlock>
        )
      },
      li({ node, className: liClass, children }) {
        if (!liClass?.includes("task-list-item")) {
          return <li className={liClass}>{children}</li>
        }
        const all = React.Children.toArray(children)
        const at = all.findIndex(
          (c) => React.isValidElement(c) && c.type === TaskInput
        )
        const first = node?.children.find((c) => c.type === "element")
        const done = first?.type === "element" && !!first.properties?.checked
        const body = all.filter((_, i) => i !== at)
        return (
          <TaskLineContext.Provider value={node?.position?.start.line}>
            <li className={liClass} data-done={done}>
              {all[at]}
              <div className="task-body min-w-0">{body}</div>
            </li>
          </TaskLineContext.Provider>
        )
      },
      input: TaskInput,
      table: ({ children }) => (
        <div className="typeset-scroll">
          <table>{children}</table>
        </div>
      ),
      img: ImageRenderer,
      ...customComponents,
    }),
    [
      enableMermaid,
      renderMermaid,
      renderCodeBlock,
      showCodeLineNumbers,
      wrapCode,
      callouts,
      customComponents,
    ]
  )

  const handleClick = (e: React.MouseEvent) => {
    const a = (e.target as HTMLElement).closest("a")
    const href = a?.getAttribute("href")
    if (!a || !href?.startsWith("#")) return
    e.preventDefault()
    const el = document.getElementById(decodeURIComponent(href.slice(1)))
    if (el && proseRef.current?.contains(el)) {
      el.scrollIntoView({ behavior: "smooth", block: "start" })
    }
  }

  return (
    <ImageAssetsContext.Provider value={assetsContextValue}>
      <TaskToggleContext.Provider value={onToggleTask}>
        <div
          ref={scrollRef}
          onScroll={onScroll}
          data-slot="markdown-preview"
          className={cn("relative h-full overflow-y-auto", className)}
        >
          {content.trim() ? (
            <div
              ref={proseRef}
              onClick={handleClick}
              className={cn(
                compact
                  ? "px-4 py-4 sm:px-5 sm:py-5"
                  : "px-5 py-6 sm:px-7 sm:py-7",
                "print:p-0",
                proseClassName
              )}
            >
              <div
                data-font={font}
                className={cn(
                  typeset && "typeset",
                  typeset && typesetClassName,
                  "mx-auto",
                  contentClassName
                )}
              >
                <ReactMarkdown
                  remarkPlugins={remarkPlugins}
                  rehypePlugins={rehypePlugins}
                  remarkRehypeOptions={
                    allowRawHtml ? { allowDangerousHtml: true } : undefined
                  }
                  components={mergedComponents}
                  urlTransform={urlTransform}
                >
                  {content}
                </ReactMarkdown>
              </div>
            </div>
          ) : (
            <div className="flex h-full min-h-32 items-center justify-center p-6 text-center text-sm text-muted-foreground">
              {emptyMessage}
            </div>
          )}
        </div>
      </TaskToggleContext.Provider>
    </ImageAssetsContext.Provider>
  )
}
