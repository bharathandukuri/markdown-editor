import type * as React from "react"

export interface MermaidRendererClassNames {
  root?: string
  diagram?: string
  tools?: string
  error?: string
  dialog?: string
}

export interface MermaidRendererProps {
  /** Mermaid diagram source string */
  code: string
  /** Color theme mode. "auto" observes <html class="dark"> automatically */
  theme?: "auto" | "light" | "dark"
  /** Optional Mermaid themeVariables overrides */
  themeVariables?: Record<string, string>
  /** Mermaid security level. Defaults to "strict" */
  securityLevel?: "strict" | "loose" | "antiscript" | "sandbox"
  /** Debounce delay in ms when updating code after first render. Defaults to 280 */
  debounceMs?: number
  /** Show copy source button. Defaults to true */
  allowCopy?: boolean
  /** Show fullscreen expand button. Defaults to true */
  allowExpand?: boolean
  /** Show SVG download button inside expand dialog. Defaults to true */
  allowDownload?: boolean
  /** Download filename (without extension). Defaults to "diagram" */
  downloadName?: string
  /** Custom error state renderer */
  renderError?: (error: string) => React.ReactNode
  /** Custom toolbar slot appended to top-right tools */
  renderTools?: (ctx: { code: string; svg: string | null }) => React.ReactNode
  /** Fallback node when code is blank */
  emptyFallback?: React.ReactNode
  /** Optional callback fired when source is copied */
  onCopy?: (code: string) => void
  /** Optional callback fired when SVG is rendered */
  onRender?: (svg: string) => void
  /** Optional callback fired when Mermaid throws a syntax error */
  onError?: (error: Error) => void
  className?: string
  classNames?: MermaidRendererClassNames
}
