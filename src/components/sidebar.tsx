import * as React from "react"
import {
  FilePlus2,
  FileText,
  ListTree,
  Pin,
  PinOff,
  Search,
  Trash2,
  X,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"
import { Kbd } from "@/components/ui/kbd"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  extractOutline,
  noteSnippet,
  noteTitle,
  relativeTime,
  type OutlineItem,
} from "@/lib/note-utils"
import type { NoteRecord } from "@/lib/notes-store"
import { cn } from "@/lib/utils"

function wordCount(content: string) {
  const trimmed = content.trim()
  return trimmed ? trimmed.split(/\s+/).length : 0
}

const NoteItem = React.memo(function NoteItem({
  note,
  active,
  query,
  onSelect,
  onPin,
  onDelete,
}: {
  note: NoteRecord
  active: boolean
  query: string
  onSelect: (id: string) => void
  onPin: (id: string) => void
  onDelete: (id: string) => void
}) {
  const title = React.useMemo(() => noteTitle(note.content), [note.content])
  const snippet = React.useMemo(
    () => noteSnippet(note.content, query),
    [note.content, query]
  )
  const words = React.useMemo(() => wordCount(note.content), [note.content])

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
        "group relative cursor-pointer rounded-lg border border-transparent px-3 py-2.5 text-left outline-none transition-all focus-visible:ring-2 focus-visible:ring-ring/50",
        active
          ? "border-border/80 bg-card shadow-xs"
          : "hover:border-border/40 hover:bg-accent/60"
      )}
    >
      <div className="flex items-center gap-1.5 pr-12">
        {note.pinned && (
          <Pin className="size-3 shrink-0 fill-primary text-primary" />
        )}
        <span
          className={cn(
            "truncate text-[13px] font-medium",
            active ? "text-foreground" : "text-foreground/90"
          )}
        >
          {title}
        </span>
      </div>

      <p className="mt-1 line-clamp-2 min-h-4 text-xs leading-snug text-muted-foreground">
        {snippet || "No additional text"}
      </p>

      <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-muted-foreground/75 tabular-nums">
        <span>{relativeTime(note.updatedAt)}</span>
        <span aria-hidden="true">&middot;</span>
        <span>{words} words</span>
      </div>

      <div className="absolute top-1.5 right-1.5 flex items-center gap-0.5 rounded-md bg-card/90 p-0.5 opacity-0 shadow-2xs ring-1 ring-border/60 backdrop-blur-xs transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
        <Button
          variant="ghost"
          size="icon"
          className="size-6 rounded-sm text-muted-foreground hover:text-foreground"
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
          className="size-6 rounded-sm text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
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
        query={query}
        onSelect={onSelect}
        onPin={onPin}
        onDelete={onDelete}
      />
    ))

  return (
    <aside className="flex h-full w-72 shrink-0 flex-col border-r bg-sidebar select-none">
      <div className="flex h-12 shrink-0 items-center justify-between border-b px-3.5">
        <div className="flex items-center gap-2">
          <h1 className="text-sm font-semibold tracking-tight">Notes</h1>
          <Badge
            variant="secondary"
            className="h-5 px-1.5 font-mono text-[10px] font-medium tabular-nums"
          >
            {notes.length}
          </Badge>
        </div>
        <Button
          size="sm"
          className="h-7 gap-1.5 pr-1.5 pl-2.5 text-xs"
          onClick={onNew}
        >
          <FilePlus2 className="size-3.5" />
          <span>New</span>
          <Kbd className="bg-primary-foreground/15 text-primary-foreground">
            Alt N
          </Kbd>
        </Button>
      </div>

      <div className="space-y-2.5 border-b px-3 py-2.5">
        <InputGroup className="h-8 bg-card shadow-2xs">
          <InputGroupAddon align="inline-start">
            <Search className="size-3.5" />
          </InputGroupAddon>
          <InputGroupInput
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && query) {
                e.stopPropagation()
                setQuery("")
              }
            }}
            placeholder="Search notes…"
            aria-label="Search notes"
            className="h-8 text-xs"
          />
          {query && (
            <InputGroupAddon align="inline-end">
              <InputGroupButton
                size="icon-xs"
                aria-label="Clear search"
                onClick={() => setQuery("")}
              >
                <X className="size-3" />
              </InputGroupButton>
            </InputGroupAddon>
          )}
        </InputGroup>

        <div className="grid grid-cols-2 gap-1 rounded-lg border bg-muted/60 p-0.5 text-xs">
          {(
            [
              ["notes", "Notes", FileText, visible.length],
              ["outline", "Outline", ListTree, outline.length],
            ] as const
          ).map(([id, label, Icon, count]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={cn(
                "flex cursor-pointer items-center justify-center gap-1.5 rounded-md px-2 py-1 font-medium transition-all",
                tab === id
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className="size-3.5" />
              <span>{label}</span>
              <span className="text-[10px] text-muted-foreground/80 tabular-nums">
                {count}
              </span>
            </button>
          ))}
        </div>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <div className="p-2">
          {tab === "notes" ? (
            visible.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-4 py-12 text-center text-muted-foreground">
                <Search className="mb-2 size-6 opacity-30" />
                <p className="text-xs font-medium text-foreground/80">
                  {query ? `No notes match “${query}”` : "No notes yet"}
                </p>
                <p className="mt-1 text-[11px]">
                  {query
                    ? "Try a different search term."
                    : "Create a new note to start writing."}
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-1">
                {pinned.length > 0 && (
                  <p className="px-2 pt-1 pb-0.5 text-[10px] font-semibold tracking-wider text-muted-foreground/80 uppercase">
                    Pinned
                  </p>
                )}
                {renderList(pinned)}
                {pinned.length > 0 && rest.length > 0 && (
                  <p className="px-2 pt-2.5 pb-0.5 text-[10px] font-semibold tracking-wider text-muted-foreground/80 uppercase">
                    All Notes
                  </p>
                )}
                {renderList(rest)}
              </div>
            )
          ) : outline.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-4 py-12 text-center text-muted-foreground">
              <ListTree className="mb-2 size-6 opacity-30" />
              <p className="text-xs font-medium text-foreground/80">
                No headings yet
              </p>
              <p className="mt-1 text-[11px]">
                Add Markdown headings (<code>#</code>, <code>##</code>) to jump
                around.
              </p>
            </div>
          ) : (
            <nav className="flex flex-col gap-0.5" aria-label="Document outline">
              {outline.map((o, i) => (
                <button
                  key={`${o.line}-${i}`}
                  type="button"
                  onClick={() => onJump(o.line)}
                  style={{ paddingLeft: 10 + (o.level - minLevel) * 12 }}
                  className={cn(
                    "group flex w-full cursor-pointer items-center gap-2 rounded-md py-1.5 pr-2.5 text-left text-[13px] transition-colors hover:bg-accent/70",
                    o.level === minLevel
                      ? "font-medium text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <span className="w-5 shrink-0 font-mono text-[10px] text-muted-foreground/60 group-hover:text-muted-foreground">
                    H{o.level}
                  </span>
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
