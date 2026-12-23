import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import type { MarkdownEditorStats } from "./types"

export interface MarkdownStatusBarProps {
  stats: MarkdownEditorStats
  showSessionImages?: boolean
  onOpenSessionImages?: () => void
  className?: string
}

export function MarkdownStatusBar({
  stats,
  showSessionImages = true,
  onOpenSessionImages,
  className,
}: MarkdownStatusBarProps) {
  return (
    <div
      data-slot="markdown-status-bar"
      className={cn(
        "flex flex-wrap items-center justify-between border-t border-border/80 bg-muted/30 px-3 py-1 text-[11px] text-muted-foreground select-none",
        className
      )}
    >
      <div className="flex items-center gap-3">
        <span>{stats.lines} lines</span>
        <span>&bull;</span>
        <span>{stats.words} words</span>
        <span>&bull;</span>
        <span>{stats.chars} chars</span>

        {showSessionImages && stats.totalImages > 0 && (
          <>
            <span>&bull;</span>
            <button
              type="button"
              onClick={onOpenSessionImages}
              className="flex cursor-pointer items-center gap-1 font-medium hover:text-foreground"
            >
              <span>{stats.totalImages} images</span>
              {stats.unusedCount > 0 ? (
                <Badge
                  variant="secondary"
                  className="h-3.5 bg-amber-500/10 px-1 py-0 text-[9px] font-medium text-amber-500"
                >
                  {stats.unusedCount} unused
                </Badge>
              ) : (
                <Badge
                  variant="secondary"
                  className="h-3.5 bg-emerald-500/10 px-1 py-0 text-[9px] font-medium text-emerald-500"
                >
                  all in use
                </Badge>
              )}
            </button>
          </>
        )}
      </div>
    </div>
  )
}
