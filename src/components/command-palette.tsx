import { FileText, type LucideIcon } from "lucide-react"
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command"
import { Kbd } from "@/components/ui/kbd"

export interface PaletteItem {
  id: string
  label: string
  hint?: string
  group: "Notes" | "Commands"
  icon?: LucideIcon
  shortcut?: string
  run: () => void
}

export function CommandPalette({
  open,
  onOpenChange,
  items,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  items: PaletteItem[]
}) {
  const notes = items.filter((it) => it.group === "Notes")
  const commands = items.filter((it) => it.group === "Commands")

  const handleSelect = (item: PaletteItem) => {
    onOpenChange(false)
    setTimeout(item.run, 30)
  }

  const renderItem = (it: PaletteItem) => {
    const Icon = it.icon ?? FileText
    return (
      <CommandItem
        key={it.id}
        value={`${it.label} ${it.hint ?? ""} ${it.id}`}
        onSelect={() => handleSelect(it)}
      >
        <Icon className="text-muted-foreground" />
        <span className="truncate">{it.label}</span>
        {it.hint && (
          <span className="truncate text-xs text-muted-foreground">
            {it.hint}
          </span>
        )}
        {it.shortcut && (
          <CommandShortcut>
            <Kbd>{it.shortcut}</Kbd>
          </CommandShortcut>
        )}
      </CommandItem>
    )
  }

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      className="top-[14%] translate-y-0 sm:max-w-xl"
    >
      <Command>
        <CommandInput placeholder="Search notes or run a command…" />
        <CommandList className="max-h-[22rem]">
          <CommandEmpty>No matching notes or commands.</CommandEmpty>
          {notes.length > 0 && (
            <CommandGroup heading="Notes">{notes.map(renderItem)}</CommandGroup>
          )}
          {notes.length > 0 && commands.length > 0 && <CommandSeparator />}
          {commands.length > 0 && (
            <CommandGroup heading="Commands">
              {commands.map(renderItem)}
            </CommandGroup>
          )}
        </CommandList>
      </Command>
    </CommandDialog>
  )
}
