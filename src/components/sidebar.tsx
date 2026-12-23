import * as React from "react"
import { ListTree, Pin, PinOff, Plus, Search, Trash2, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Kbd } from "@/components/ui/kbd"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import {
  extractOutline,
  noteTitle,
  relativeTime,
  type OutlineItem,
} from "@/lib/note-utils"
import type { NoteRecord } from "@/lib/notes-store"
import { cn } from "@/lib/utils"

const NoteItem = React.memo(function NoteItem({
  note,
  active,
  onSelect,
  onPin,
  onDelete,
}: {
  note: NoteRecord
  active: boolean
  onSelect: (id: string) => void
  onPin: (id: string) => void
  onDelete: (id: string) => void
}) {
  const title = React.useMemo(() => noteTitle(note.content), [note.content])

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect(note.id)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          onSelect(note.id)
        }
      }}
      data-active={active}
      className={cn(
        "group relative flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-1.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50",
        active
          ? "bg-card text-foreground shadow-2xs ring-1 ring-border/60"
          : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
      )}
    >
      {note.pinned && (
        <Pin className="size-3 shrink-0 fill-primary/80 text-primary" />
      )}
      <span
        className={cn(
          "min-w-0 flex-1 truncate text-[13px]",
          active ? "font-medium text-foreground" : "font-normal"
        )}
      >
        {title}
      </span>

      <span className="shrink-0 text-[11px] text-muted-foreground/65 tabular-nums group-focus-within:hidden group-hover:hidden">
        {relativeTime(note.updatedAt)}
      </span>

      <div className="hidden shrink-0 items-center gap-0.5 group-focus-within:flex group-hover:flex">
        <Button
          variant="ghost"
          size="icon"
          className="size-5 rounded-sm text-muted-foreground hover:text-foreground"
          aria-label={note.pinned ? "Unpin note" : "Pin note"}
          onClick={(e) => {
            e.stopPropagation()
            onPin(note.id)
          }}
        >
          {note.pinned ? (
            <PinOff className="size-3" />
          ) : (
            <Pin className="size-3" />
          )}
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="size-5 rounded-sm text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          aria-label="Delete note"
          onClick={(e) => {
            e.stopPropagation()
            onDelete(note.id)
          }}
        >
          <Trash2 className="size-3" />
        </Button>
      </div>
    </div>
  )
})

export function Sidebar({
  notes,
  activeId,
  activeContent,
  onSelect,
  onNew,
  onPin,
  onDelete,
  onJump,
}: {
  notes: NoteRecord[]
  activeId: string
  activeContent: string
  onSelect: (id: string) => void
  onNew: () => void
  onPin: (id: string) => void
  onDelete: (id: string) => void
  onJump: (line: number) => void
}) {
  const [tab, setTab] = React.useState<"notes" | "outline">("notes")
  const [query, setQuery] = React.useState("")
  const deferredContent = React.useDeferredValue(activeContent)
  const outline = React.useMemo<OutlineItem[]>(
    () => extractOutline(deferredContent),
    [deferredContent]
  )

  const visible = React.useMemo(() => {
    const q = query.trim().toLowerCase()
    const sorted = [...notes].sort(
      (a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt
    )
    if (!q) return sorted
    return sorted.filter(
      (n) =>
        noteTitle(n.content).toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q)
    )
  }, [notes, query])

  const pinned = visible.filter((n) => n.pinned)
  const rest = visible.filter((n) => !n.pinned)
  const minLevel = outline.length ? Math.min(...outline.map((o) => o.level)) : 1

  const renderList = (items: NoteRecord[]) =>
    items.map((n) => (
      <NoteItem
        key={n.id}
        note={n}
        active={n.id === activeId}
        onSelect={onSelect}
        onPin={onPin}
        onDelete={onDelete}
      />
    ))

  return (
    <aside className="flex h-full w-60 shrink-0 flex-col border-r border-sidebar-border/80 bg-sidebar select-none">
      <div className="flex h-12 shrink-0 items-center justify-between px-3">
        <div className="flex items-center gap-3 text-xs">
          {(
            [
              ["notes", "Notes", visible.length],
              ["outline", "Outline", outline.length],
            ] as const
          ).map(([id, label, count]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={cn(
                "relative cursor-pointer py-1 font-medium transition-colors",
                tab === id
                  ? "text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <span>{label}</span>
              <span className="ml-1 text-[10px] text-muted-foreground/70 tabular-nums">
                {count}
              </span>
              {tab === id && (
                <span className="absolute right-0 bottom-0 left-0 h-0.5 rounded-full bg-primary" />
              )}
            </button>
          ))}
        </div>

        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="New note"
                onClick={onNew}
                className="text-muted-foreground hover:text-foreground"
              >
                <Plus className="size-4" />
              </Button>
            }
          />
          <TooltipContent className="flex items-center gap-2">
            New note <Kbd>Alt N</Kbd>
          </TooltipContent>
        </Tooltip>
      </div>

      {tab === "notes" && (
        <div className="px-2.5 pb-2">
          <div className="flex h-7 items-center gap-1.5 rounded-md bg-muted/50 px-2 text-xs transition-colors focus-within:bg-card focus-within:ring-1 focus-within:ring-border">
            <Search className="size-3.5 shrink-0 text-muted-foreground/70" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape" && query) {
                  e.stopPropagation()
                  setQuery("")
                }
              }}
              placeholder="Filter notes…"
              aria-label="Search notes"
              className="w-full min-w-0 bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground/70"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery("")}
                className="cursor-pointer rounded-sm p-0.5 text-muted-foreground hover:text-foreground"
              >
                <X className="size-3" />
              </button>
            )}
          </div>
        </div>
      )}

      <ScrollArea className="min-h-0 flex-1">
        <div className="px-2 pb-3">
          {tab === "notes" ? (
            visible.length === 0 ? (
              <div className="px-3 py-10 text-center text-xs text-muted-foreground">
                {query ? `No notes match “${query}”` : "No notes yet"}
              </div>
            ) : (
              <div className="flex flex-col gap-0.5">
                {pinned.length > 0 && (
                  <p className="px-2.5 pt-1 pb-0.5 text-[10px] font-medium tracking-wider text-muted-foreground/65 uppercase">
                    Pinned
                  </p>
                )}
                {renderList(pinned)}
                {pinned.length > 0 && rest.length > 0 && (
                  <p className="px-2.5 pt-2.5 pb-0.5 text-[10px] font-medium tracking-wider text-muted-foreground/65 uppercase">
                    Notes
                  </p>
                )}
                {renderList(rest)}
              </div>
            )
          ) : outline.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-3 py-10 text-center text-xs text-muted-foreground">
              <ListTree className="mb-1.5 size-5 opacity-30" />
              <p>No headings yet</p>
            </div>
          ) : (
            <nav className="flex flex-col gap-0.5" aria-label="Document outline">
              {outline.map((o, i) => (
                <button
                  key={`${o.line}-${i}`}
                  type="button"
                  onClick={() => onJump(o.line)}
                  style={{ paddingLeft: 10 + (o.level - minLevel) * 10 }}
                  className={cn(
                    "flex w-full cursor-pointer items-center gap-2 rounded-md py-1 pr-2 text-left text-[12.5px] transition-colors hover:bg-accent/50",
                    o.level === minLevel
                      ? "font-medium text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <span className="truncate">{o.text}</span>
                </button>
              ))}
            </nav>
          )}
        </div>
      </ScrollArea>
    </aside>
  )
}
