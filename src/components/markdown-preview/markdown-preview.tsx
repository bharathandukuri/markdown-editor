import * as React from "react"
import ReactMarkdown, {
  defaultUrlTransform,
  type Components,
} from "react-markdown"
import remarkGfm from "remark-gfm"
import remarkMath from "remark-math"
import rehypeRaw from "rehype-raw"
import rehypeSanitize from "rehype-sanitize"
import rehypeSlug from "rehype-slug"
import rehypeKatex from "rehype-katex"
import "katex/dist/katex.min.css"
import { Check } from "lucide-react"
import { cn } from "@/lib/utils"
import type { UploadedImage } from "../markdown/types"
import {
  hastText,
  rehypeAlerts,
  rehypeBlockLines,
  sanitizeSchema,
} from "./plugins"
import { CalloutBlock } from "./renderers/callout-block"
import { CodeBlockRenderer } from "./renderers/code-block-renderer"
import {
  ImageAssetsContext,
  TaskLineContext,
  TaskToggleContext,
} from "./renderers/contexts"
import { ImageRenderer } from "./renderers/image-renderer"
import { MermaidBlock } from "./renderers/mermaid-block"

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

export interface MarkdownPreviewProps {
  content: string
  className?: string
  contentClassName?: string
  /** Images embedded in the document, referenced in markdown as asset:<id> */
  images?: UploadedImage[]
  emptyMessage?: React.ReactNode
  font?: "serif" | "sans"
  /** Apply shadcn/typeset typography styles. Defaults to true */
  typeset?: boolean
  /** Preset and width classes applied alongside `typeset`. Defaults to "typeset-docs max-w-[37em]" */
  typesetClassName?: string
  /** Show line numbers in fenced code blocks. Defaults to true */
  showCodeLineNumbers?: boolean
  /** Wrap long lines inside fenced code blocks. Defaults to false */
  wrapCode?: boolean
  /** Render ```mermaid code blocks as diagrams. Defaults to true */
  enableMermaid?: boolean
  /** Custom react-markdown component overrides */
  components?: Components
  scrollRef?: React.Ref<HTMLDivElement>
  onScroll?: React.UIEventHandler<HTMLDivElement>
  /** Enables clicking task-list checkboxes; receives the 1-based source line */
  onToggleTask?: (line: number) => void
}

const remarkPlugins = [remarkGfm, remarkMath]
const rehypePlugins = [
  rehypeRaw,
  [rehypeSanitize, sanitizeSchema],
  rehypeSlug,
  rehypeAlerts,
  rehypeBlockLines,
  [rehypeKatex, { throwOnError: false, strict: "ignore" }],
] as React.ComponentProps<typeof ReactMarkdown>["rehypePlugins"]

export function MarkdownPreview({
  content,
  className,
  contentClassName,
  images,
  emptyMessage = "Nothing to preview yet.",
  font = "sans",
  typeset = true,
  typesetClassName = "typeset-docs max-w-[37em]",
  showCodeLineNumbers = true,
  wrapCode = false,
  enableMermaid = true,
  components: customComponents,
  scrollRef,
  onScroll,
  onToggleTask,
}: MarkdownPreviewProps) {
  const assets = React.useMemo(
    () => Object.fromEntries((images ?? []).map((i) => [i.fileId, i.url])),
    [images]
  )
  const proseRef = React.useRef<HTMLDivElement>(null)

  const mergedComponents = React.useMemo<Components>(
    () => ({
      pre({ node, children }) {
        const codeEl = node?.children.find(
          (c) => c.type === "element" && c.tagName === "code"
        )
        if (!codeEl || codeEl.type !== "element") return <pre>{children}</pre>
        const classes = (codeEl.properties?.className as string[] | undefined) ?? []
        const language = classes.find((c) => c.startsWith("language-"))?.slice(9)
        const code = hastText(codeEl).replace(/\n$/, "")
        return enableMermaid && language === "mermaid" ? (
          <MermaidBlock code={code} />
        ) : (
          <CodeBlockRenderer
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
    [enableMermaid, showCodeLineNumbers, wrapCode, customComponents]
  )

  // In-page links (#heading, footnotes) scroll inside the preview instead of changing the URL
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
    <ImageAssetsContext.Provider value={assets}>
      <TaskToggleContext.Provider value={onToggleTask}>
        <div
          ref={scrollRef}
          onScroll={onScroll}
          className={cn("relative h-full overflow-y-auto", className)}
        >
          {content.trim() ? (
            <div ref={proseRef} onClick={handleClick} className="px-8 pt-10 pb-40 print:p-0">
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
                  remarkRehypeOptions={{ allowDangerousHtml: true }}
                  components={mergedComponents}
                  urlTransform={urlTransform}
                >
                  {content}
                </ReactMarkdown>
              </div>
            </div>
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
              {emptyMessage}
            </div>
          )}
        </div>
      </TaskToggleContext.Provider>
    </ImageAssetsContext.Provider>
  )
}
