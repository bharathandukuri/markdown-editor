import * as React from "react"

export interface Settings {
  previewFont: "serif" | "sans"
  fontSize: number
  syncScroll: boolean
  wordWrap: boolean
  lineNumbers: boolean
}
const DEFAULTS: Settings = { previewFont: "sans", fontSize: 14, syncScroll: true, wordWrap: true, lineNumbers: true }
const KEY = "md-editor-settings"

const Ctx = React.createContext<{ settings: Settings; update: (p: Partial<Settings>) => void }>({
  settings: DEFAULTS,
  update: () => {},
})

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = React.useState<Settings>(() => {
    try {
      return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }
    } catch {
      return DEFAULTS
    }
  })
  const update = React.useCallback((p: Partial<Settings>) => {
    setSettings((s) => {
      const next = { ...s, ...p }
      try {
        localStorage.setItem(KEY, JSON.stringify(next))
      } catch {
        /* ignore */
      }
      return next
    })
  }, [])
  const value = React.useMemo(() => ({ settings, update }), [settings, update])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export const useSettings = () => React.useContext(Ctx)
