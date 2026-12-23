import type * as React from "react"
import type { Components } from "react-markdown"
import type { Options as SanitizeSchema } from "rehype-sanitize"
import type { LucideIcon } from "lucide-react"

export interface PreviewAsset {
  fileId: string
  url: string
}

export interface CalloutMeta {
  label: string
  color: string
  icon: LucideIcon
}

export interface MarkdownPreviewProps {
  /** Raw Markdown string to parse and render */
  content: string
  /** Optional embedded assets ({ fileId, url }) resolved when Markdown references asset:<id> */
  images?: PreviewAsset[]
  /** Custom asset URL resolver (called before built-in asset:<id> lookup) */
  resolveAssetUrl?: (src: string) => string | undefined
  /** Empty state message when content is blank */
  emptyMessage?: React.ReactNode
  /** Reading font preset. Defaults to "sans" */
  font?: "serif" | "sans"
  /** Apply shadcn/typeset typography styles. Defaults to true */
  typeset?: boolean
  /** Preset and width classes applied alongside `typeset`. Defaults to "typeset-docs max-w-[37em]" */
  typesetClassName?: string
  /** Tighter container padding for compact cards and split views. Defaults to false */
  compact?: boolean
  /** Show line numbers in fenced code blocks. Defaults to true */
  showCodeLineNumbers?: boolean
  /** Wrap long lines inside fenced code blocks. Defaults to false */
  wrapCode?: boolean
  /** Enable KaTeX math parsing & rendering. Defaults to true */
  enableMath?: boolean
  /** Allow sanitized raw HTML inside Markdown. Defaults to true */
  allowRawHtml?: boolean
  /** Optional rehype-sanitize schema override */
  sanitizeSchema?: SanitizeSchema
  /** Render ```mermaid code blocks with MermaidRenderer. Defaults to true */
  enableMermaid?: boolean
  /** Optional custom Mermaid renderer slot */
  renderMermaid?: (code: string) => React.ReactNode
  /** Optional custom code block renderer slot */
  renderCodeBlock?: (ctx: {
    code: string
    language?: string
  }) => React.ReactNode
  /** Custom callout metadata overrides keyed by lowercase directive name */
  callouts?: Record<string, CalloutMeta>
  /** Enables clicking task-list checkboxes; receives the 1-based source line */
  onToggleTask?: (line: number) => void
  /** Custom react-markdown component overrides */
  components?: Components
  scrollRef?: React.Ref<HTMLDivElement>
  onScroll?: React.UIEventHandler<HTMLDivElement>
  className?: string
  proseClassName?: string
  contentClassName?: string
}
