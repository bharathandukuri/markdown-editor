import * as React from "react"
import {
  CircleCheck,
  CircleHelp,
  Info,
  Lightbulb,
  MessageSquareWarning,
  OctagonAlert,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react"

const CALLOUTS: Record<
  string,
  { label: string; color: string; icon: LucideIcon }
> = {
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
  children,
}: {
  type?: string
  title?: string
  children: React.ReactNode
}) {
  const meta = type ? CALLOUTS[type] : undefined
  if (!meta) return <blockquote>{children}</blockquote>
  const Icon = meta.icon
  return (
    <blockquote
      className="md-callout"
      data-alert={type}
      style={{ "--c": meta.color } as React.CSSProperties}
    >
      <div className="md-callout-title" data-not-typeset>
        <Icon /> {title || meta.label}
      </div>
      {children}
    </blockquote>
  )
}
