import type * as React from "react"
import type { LucideIcon } from "lucide-react"

export interface UploadedImage {
  fileId: string
  url: string
  originalFileName: string
  size: number
  contentType: string
  uploadedAt: string
}

export interface MarkdownEditorStats {
  lines: number
  words: number
  chars: number
  referencedCount: number
  unusedCount: number
  totalImages: number
}

export type ToolbarGroupId =
  | "history"
  | "heading"
  | "inline"
  | "math"
  | "code"
  | "list"
  | "insert"
  | "link"
  | "image"
  | "session-images"

export type ToolbarActionId =
  | "undo"
  | "redo"
  | "h1"
  | "h2"
  | "h3"
  | "bold"
  | "italic"
  | "underline"
  | "strikethrough"
  | "subscript"
  | "superscript"
  | "inline-code"
  | "code-block"
  | "inline-math"
  | "block-math"
  | "bullet-list"
  | "number-list"
  | "quote"
  | "table"
  | "hr"
  | "link"
  | "image"
  | "session-images"

export type ToolbarItem = ToolbarGroupId | ToolbarActionId

export type ToolbarConfig = "all" | "simple" | "minimal" | ToolbarItem[]

export interface ToolbarActionDef {
  id: string
  label: string
  icon: LucideIcon
  shortcut?: string
  group: "history" | "heading" | "inline" | "code" | "math" | "list" | "insert"
  type: "inline" | "block" | "heading" | "custom"
  prefix?: string
  suffix?: string
  fallback?: string
  level?: 1 | 2 | 3
}

export interface MarkdownEditorAdapter {
  getValue: () => string
  getSelectedText: () => string
  insertText: (text: string) => void
  wrapSelection: (before: string, after: string, defaultText?: string) => void
  replaceCurrentLine: (updater: (lineText: string) => string) => void
  undo?: () => void
  redo?: () => void
  focus?: () => void
  canUndo?: boolean
  canRedo?: boolean
}

export interface MarkdownToolbarProps {
  /** Editor adapter handling formatting actions (works with textarea, CodeMirror, Monaco, etc.) */
  adapter?: MarkdownEditorAdapter
  /** Optional custom handler overriding/intercepting built-in adapter execution */
  onExecuteAction?: (action: ToolbarActionDef) => void
  onOpenLinkDialog?: () => void
  onOpenImageDialog?: () => void
  onOpenSessionImagesDialog?: () => void
  sessionImageCount?: number
  showSessionImages?: boolean
  showShortcuts?: boolean
  canUndo?: boolean
  canRedo?: boolean
  disabled?: boolean
  className?: string
  /** Preset name or array of group/action IDs */
  toolbar?: boolean | ToolbarConfig
  /** Override or extend the default toolbar action definitions */
  actions?: ToolbarActionDef[]
  /** Custom trailing actions rendered on the right side of the toolbar */
  extraActions?: React.ReactNode
}
