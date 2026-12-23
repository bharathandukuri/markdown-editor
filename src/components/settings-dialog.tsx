import * as React from "react"
import { Download, Minus, Plus, Upload } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { Switch } from "@/components/ui/switch"
import { cn } from "@/lib/utils"
import { useSettings } from "./settings"
import { useTheme, type Theme } from "./theme-provider"

function Segmented<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="flex rounded-md border bg-muted/60 p-0.5">
      {options.map(([v, label]) => (
        <button
          key={v}
          onClick={() => onChange(v)}
          aria-pressed={value === v}
          className={cn("rounded px-3 py-1 text-xs font-medium transition-colors", value === v ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground")}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-6 py-2.5">
      <div>
        <div className="text-sm font-medium">{label}</div>
        {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
      </div>
      {children}
    </div>
  )
}

export function SettingsDialog({
  open, onOpenChange, onExportLibrary, onImportLibrary,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  onExportLibrary: () => void
  onImportLibrary: () => void
}) {
  const { settings, update } = useSettings()
  const { theme, setTheme } = useTheme()
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-1 p-5 sm:max-w-md">
        <DialogTitle className="pb-2 text-base">Settings</DialogTitle>
        <div className="divide-y">
          <Row label="Theme">
            <Segmented<Theme> value={theme} onChange={setTheme} options={[["light", "Light"], ["dark", "Dark"], ["system", "System"]]} />
          </Row>
          <Row label="Reading font" hint="Used in the preview">
            <Segmented value={settings.previewFont} onChange={(previewFont) => update({ previewFont })} options={[["serif", "Serif"], ["sans", "Sans"]]} />
          </Row>
          <Row label="Editor font size">
            <div className="flex items-center gap-1">
              <Button variant="outline" size="icon" className="size-7" aria-label="Smaller" onClick={() => update({ fontSize: Math.max(11, settings.fontSize - 1) })}><Minus className="size-3" /></Button>
              <span className="w-8 text-center text-sm tabular-nums">{settings.fontSize}</span>
              <Button variant="outline" size="icon" className="size-7" aria-label="Larger" onClick={() => update({ fontSize: Math.min(22, settings.fontSize + 1) })}><Plus className="size-3" /></Button>
            </div>
          </Row>
          <Row label="Wrap long lines"><Switch checked={settings.wordWrap} onCheckedChange={(wordWrap) => update({ wordWrap })} aria-label="Wrap long lines" /></Row>
          <Row label="Line numbers"><Switch checked={settings.lineNumbers} onCheckedChange={(lineNumbers) => update({ lineNumbers })} aria-label="Line numbers" /></Row>
          <Row label="Synchronized scrolling" hint="Keep editor and preview aligned in split view">
            <Switch checked={settings.syncScroll} onCheckedChange={(syncScroll) => update({ syncScroll })} aria-label="Synchronized scrolling" />
          </Row>
          <div className="pt-3">
            <div className="text-sm font-medium">Library backup</div>
            <p className="mt-0.5 mb-2.5 text-xs text-muted-foreground">
              Notes are stored in this browser. Export every note and image into one file to move to another device.
            </p>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" className="gap-1.5" onClick={onExportLibrary}><Download className="size-3.5" /> Export library</Button>
              <Button variant="outline" size="sm" className="gap-1.5" onClick={onImportLibrary}><Upload className="size-3.5" /> Import library</Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
