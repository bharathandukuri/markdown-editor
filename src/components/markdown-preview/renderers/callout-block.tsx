import * as React from "react"
import {
  CircleCheck,
  CircleHelp,
  Info,
  Lightbulb,
  MessageSquareWarning,
  OctagonAlert,
  TriangleAlert,
} from "lucide-react"
import type { CalloutMeta } from "../types"

export const DEFAULT_CALLOUTS: Record<string, CalloutMeta> = {
  note: { label: "Note", color: "#2f81f7", icon: Info },
  info: { label: "Info", color: "#0ea5e9", icon: Info },
  tip: { label: "Tip", color: "#1a9f62", icon: Lightbulb },
  success: { label: "Success", color: "#22a559", icon: CircleCheck },
  important: {
    label: "Important",
    color: "#8b5cf6",
    icon: MessageSquareWarning,
  },
  question: { label: "Question", color: "#d97706", icon: CircleHelp },
  warning: { label: "Warning", color: "#d29922", icon: TriangleAlert },
  caution: { label: "Caution", color: "#e5484d", icon: OctagonAlert },
  danger: { label: "Danger", color: "#e5484d", icon: OctagonAlert },
}

export function CalloutBlock({
  type,
  title,
  callouts,
  children,
}: {
  type?: string
  title?: string
  callouts?: Record<string, CalloutMeta>
  children: React.ReactNode
}) {
  const palette = callouts
    ? { ...DEFAULT_CALLOUTS, ...callouts }
    : DEFAULT_CALLOUTS
  const meta = type ? palette[type] : undefined
  if (!meta) return <blockquote>{children}</blockquote>
  const Icon = meta.icon
  return (
    <blockquote
      data-slot="markdown-callout"
      data-alert={type}
      style={{ "--callout-color": meta.color } as React.CSSProperties}
    >
      <div data-slot="markdown-callout-title" data-not-typeset>
        <Icon /> {title || meta.label}
      </div>
      {children}
    </blockquote>
  )
}
