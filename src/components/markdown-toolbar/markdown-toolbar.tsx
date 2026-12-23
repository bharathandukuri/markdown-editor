"use client"

import * as React from "react"
import { Image as ImageIcon, Images, Link as LinkIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { Kbd } from "@/components/ui/kbd"
import { Separator } from "@/components/ui/separator"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { executeToolbarAction } from "./adapters/markdown-ops"
import { ToolbarAction } from "./toolbar-action"
import { formatShortcut, TOOLBAR_ACTIONS } from "./toolbar-config"
import type {
  MarkdownToolbarProps,
  ToolbarActionDef,
  ToolbarItem,
} from "./types"

const PRESET_SIMPLE: ToolbarItem[] = [
  "heading",
  "inline",
  "list",
  "insert",
  "link",
  "image",
  "session-images",
]

const PRESET_MINIMAL: ToolbarItem[] = ["inline", "list", "link"]

const GROUP_ORDER: ToolbarActionDef["group"][] = [
  "history",
  "heading",
  "inline",
  "math",
  "code",
  "list",
  "insert",
]

export function MarkdownToolbar({
  adapter,
  onExecuteAction,
  onOpenLinkDialog,
  onOpenImageDialog,
  onOpenSessionImagesDialog,
  sessionImageCount = 0,
  showSessionImages = true,
  showShortcuts = true,
  canUndo: canUndoProp,
  canRedo: canRedoProp,
  disabled = false,
  className,
  toolbar = "all",
  actions = TOOLBAR_ACTIONS,
  extraActions,
}: MarkdownToolbarProps) {
  const canUndo = canUndoProp ?? adapter?.canUndo ?? true
  const canRedo = canRedoProp ?? adapter?.canRedo ?? true

  const enabledSet = React.useMemo<Set<string> | null>(() => {
    if (toolbar === "all" || toolbar === true) return null
    if (toolbar === "simple") return new Set(PRESET_SIMPLE)
    if (toolbar === "minimal") return new Set(PRESET_MINIMAL)
    if (Array.isArray(toolbar)) return new Set(toolbar)
    return null
  }, [toolbar])

  const isEnabled = React.useCallback(
    (id: string, group?: string) => {
      if (!enabledSet) return true
      return enabledSet.has(id) || (group ? enabledSet.has(group) : false)
    },
    [enabledSet]
  )

  const handleAction = React.useCallback(
    (action: ToolbarActionDef) => {
      if (onExecuteAction) {
        onExecuteAction(action)
        return
      }
      if (adapter) {
        executeToolbarAction(adapter, action)
      }
    },
    [adapter, onExecuteAction]
  )

  const groupedSections = React.useMemo(
    () =>
      GROUP_ORDER.map((group) => ({
        group,
        items: actions.filter(
          (a) => a.group === group && isEnabled(a.id, group)
        ),
      })).filter((g) => g.items.length > 0),
    [actions, isEnabled]
  )

  const showLink = Boolean(onOpenLinkDialog) && isEnabled("link", "link")
  const showImage = Boolean(onOpenImageDialog) && isEnabled("image", "image")
  const showSessionImagesBtn =
    Boolean(onOpenSessionImagesDialog) &&
    showSessionImages &&
    isEnabled("session-images", "session-images")

  if (toolbar === false) {
    return null
  }

  const sections: React.ReactNode[] = groupedSections.map(
    ({ group, items }) => (
      <React.Fragment key={group}>
        {items.map((action) => (
          <ToolbarAction
            key={action.id}
            action={action}
            showShortcut={showShortcuts}
            disabled={
              disabled ||
              (action.id === "undo" && !canUndo) ||
              (action.id === "redo" && !canRedo)
            }
            onExecute={handleAction}
          />
        ))}
      </React.Fragment>
    )
  )

  if (showLink || showImage || showSessionImagesBtn) {
    sections.push(
      <React.Fragment key="media-links">
        {showLink && (
          <Tooltip>
            <TooltipTrigger
              type="button"
              disabled={disabled}
              onClick={onOpenLinkDialog}
              className={cn(
                "inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:bg-muted focus-visible:outline-none",
                disabled &&
                  "cursor-not-allowed opacity-40 hover:bg-transparent hover:text-muted-foreground"
              )}
              aria-label="Insert Link"
            >
              <LinkIcon className="h-3.5 w-3.5" />
            </TooltipTrigger>
            <TooltipContent side="top" className="rounded-md text-xs">
              <div className="flex items-center gap-1.5 font-medium">
                <span>Insert Link</span>
                {showShortcuts && (
                  <Kbd className="h-4 px-1 font-mono text-[10px]">
                    {formatShortcut("Mod+K")}
                  </Kbd>
                )}
              </div>
            </TooltipContent>
          </Tooltip>
        )}

        {showImage && (
          <Tooltip>
            <TooltipTrigger
              type="button"
              disabled={disabled}
              onClick={onOpenImageDialog}
              className={cn(
                "inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:bg-muted focus-visible:outline-none",
                disabled &&
                  "cursor-not-allowed opacity-40 hover:bg-transparent hover:text-muted-foreground"
              )}
              aria-label="Insert or Edit Image"
            >
              <ImageIcon className="h-3.5 w-3.5" />
            </TooltipTrigger>
            <TooltipContent side="top" className="rounded-md text-xs">
              <div className="flex items-center gap-1.5 font-medium">
                <span>Insert / Edit Image</span>
                {showShortcuts && (
                  <Kbd className="h-4 px-1 font-mono text-[10px]">
                    {formatShortcut("Mod+Alt+I")}
                  </Kbd>
                )}
              </div>
            </TooltipContent>
          </Tooltip>
        )}

        {showSessionImagesBtn && (
          <Tooltip>
            <TooltipTrigger
              type="button"
              disabled={disabled}
              onClick={onOpenSessionImagesDialog}
              className={cn(
                "inline-flex h-7 cursor-pointer items-center justify-center gap-1 rounded-md px-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:bg-muted focus-visible:outline-none",
                disabled &&
                  "cursor-not-allowed opacity-40 hover:bg-transparent hover:text-muted-foreground"
              )}
              aria-label="Session Images"
            >
              <Images className="h-3.5 w-3.5" />
              {sessionImageCount > 0 && (
                <span className="rounded-full bg-muted px-1 font-mono text-[10px] font-medium text-foreground tabular-nums">
                  {sessionImageCount}
                </span>
              )}
            </TooltipTrigger>
            <TooltipContent side="top" className="rounded-md text-xs">
              <span>Session Images ({sessionImageCount})</span>
            </TooltipContent>
          </Tooltip>
        )}
      </React.Fragment>
    )
  }

  if (sections.length === 0 && !extraActions) {
    return null
  }

  return (
    <TooltipProvider>
      <div
        data-slot="markdown-toolbar"
        className={cn(
          "flex flex-wrap items-center justify-between gap-1 border-b border-border/80 bg-muted/40 px-2 py-1 select-none",
          className
        )}
      >
        <div className="flex flex-wrap items-center gap-0.5">
          {sections.map((section, idx) => (
            <React.Fragment key={idx}>
              {idx > 0 && (
                <Separator
                  orientation="vertical"
                  className="mx-1 my-auto h-4 bg-border/60"
                />
              )}
              {section}
            </React.Fragment>
          ))}
        </div>
        {extraActions && (
          <div className="flex items-center gap-1">{extraActions}</div>
        )}
      </div>
    </TooltipProvider>
  )
}
