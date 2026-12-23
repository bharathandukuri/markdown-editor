import {
  ChevronDown,
  Code2,
  Columns2,
  Download,
  Eye,
  FileCode2,
  Maximize2,
  Monitor,
  Moon,
  PanelLeft,
  Printer,
  Search,
  Settings as SettingsIcon,
  Sun,
  type LucideIcon,
} from "lucide-react"
import type { MarkdownViewMode } from "@/components/markdown-editor"
import type { Theme } from "@/components/theme-provider"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Kbd } from "@/components/ui/kbd"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

export const VIEWS: {
  id: MarkdownViewMode
  label: string
  icon: LucideIcon
  key: string
}[] = [
  { id: "edit", label: "Editor", icon: Code2, key: "1" },
  { id: "split", label: "Split", icon: Columns2, key: "2" },
  { id: "preview", label: "Preview", icon: Eye, key: "3" },
]

function HeaderIconButton({
  label,
  icon: Icon,
  onClick,
  active,
  shortcut,
  className,
}: {
  label: string
  icon: LucideIcon
  onClick: () => void
  active?: boolean
  shortcut?: string
  className?: string
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label={label}
            onClick={onClick}
            className={cn(
              "size-8 text-muted-foreground hover:text-foreground",
              active && "bg-card text-foreground shadow-xs",
              className
            )}
          >
            <Icon className="size-4" />
          </Button>
        }
      />
      <TooltipContent className="flex items-center gap-2">
        {label}
        {shortcut && <Kbd>{shortcut}</Kbd>}
      </TooltipContent>
    </Tooltip>
  )
}

export interface AppHeaderProps {
  title: string
  saveState: "saved" | "saving"
  mode: MarkdownViewMode
  onModeChange: (mode: MarkdownViewMode) => void
  sidebarOpen: boolean
  onToggleSidebar: () => void
  onOpenPalette: () => void
  onSaveMd: () => void
  onSavePdf: () => void
  onEnterFocus: () => void
  theme: Theme
  onCycleTheme: () => void
  onOpenSettings: () => void
  modKey: string
}

export function AppHeader({
  title,
  saveState,
  mode,
  onModeChange,
  sidebarOpen,
  onToggleSidebar,
  onOpenPalette,
  onSaveMd,
  onSavePdf,
  onEnterFocus,
  theme,
  onCycleTheme,
  onOpenSettings,
  modKey,
}: AppHeaderProps) {
  const ThemeIcon = theme === "dark" ? Moon : theme === "light" ? Sun : Monitor

  return (
    <header className="flex h-12 shrink-0 items-center gap-2 border-b px-3">
      <HeaderIconButton
        label={sidebarOpen ? "Hide sidebar" : "Show sidebar"}
        icon={PanelLeft}
        shortcut={`${modKey} \\`}
        onClick={onToggleSidebar}
      />

      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <h2 className="truncate text-sm font-medium">{title}</h2>
        <span
          className={cn(
            "flex shrink-0 items-center gap-1.5 text-[11px] text-muted-foreground transition-opacity",
            saveState === "saving" ? "opacity-100" : "opacity-70"
          )}
        >
          <span
            className={cn(
              "size-1.5 rounded-full",
              saveState === "saving"
                ? "animate-pulse bg-amber-500"
                : "bg-primary"
            )}
          />
          {saveState === "saving" ? "Saving…" : "Saved"}
        </span>
      </div>

      <div className="flex items-center gap-0.5 rounded-lg border bg-muted/70 p-0.5">
        {VIEWS.map((v) => (
          <HeaderIconButton
            key={v.id}
            label={`${v.label} view`}
            icon={v.icon}
            shortcut={`Alt ${v.key}`}
            active={mode === v.id}
            onClick={() => onModeChange(v.id)}
            className="size-7"
          />
        ))}
      </div>

      <div className="flex items-center gap-1">
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="outline"
                size="sm"
                onClick={onOpenPalette}
                className="h-8 gap-2 px-2.5 text-xs font-normal text-muted-foreground"
              >
                <Search className="size-3.5" /> Search <Kbd>{modKey} P</Kbd>
              </Button>
            }
          />
          <TooltipContent>Search notes and commands</TooltipContent>
        </Tooltip>

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="outline"
                size="sm"
                aria-label="Save"
                className="h-8 gap-1.5 px-2.5 text-xs font-medium"
              >
                <Download className="size-3.5" />
                <span>Save</span>
                <ChevronDown className="size-3 text-muted-foreground" />
              </Button>
            }
          />
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem onClick={onSaveMd}>
              <FileCode2 />
              <span>Save as .md</span>
              <DropdownMenuShortcut>
                <Kbd>{modKey} S</Kbd>
              </DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onSavePdf}>
              <Printer />
              <span>Save as PDF</span>
              <DropdownMenuShortcut>
                <Kbd>Alt P</Kbd>
              </DropdownMenuShortcut>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <HeaderIconButton
          label="Focus mode"
          icon={Maximize2}
          shortcut="Alt Z"
          onClick={onEnterFocus}
        />
        <HeaderIconButton
          label={`Theme: ${theme}`}
          icon={ThemeIcon}
          onClick={onCycleTheme}
        />
        <HeaderIconButton
          label="Settings"
          icon={SettingsIcon}
          onClick={onOpenSettings}
        />
      </div>
    </header>
  )
}
