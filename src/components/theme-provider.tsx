import * as React from "react"

export type Theme = "light" | "dark" | "system"
const KEY = "md-editor-theme"

interface ThemeCtx {
  theme: Theme
  /** true when the UI is currently dark (system preference resolved) */
  isDark: boolean
  setTheme: (t: Theme) => void
}
const Ctx = React.createContext<ThemeCtx>({
  theme: "system",
  isDark: false,
  setTheme: () => {},
})

function readStored(): Theme {
  try {
    const v = localStorage.getItem(KEY)
    if (v === "light" || v === "dark" || v === "system") return v
  } catch {
    /* storage unavailable */
  }
  return "system"
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = React.useState<Theme>(readStored)
  const [systemDark, setSystemDark] = React.useState(
    () => window.matchMedia("(prefers-color-scheme: dark)").matches
  )

  React.useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)")
    const on = () => setSystemDark(mq.matches)
    mq.addEventListener("change", on)
    return () => mq.removeEventListener("change", on)
  }, [])

  const isDark = theme === "dark" || (theme === "system" && systemDark)
  React.useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark)
    document.documentElement.style.colorScheme = isDark ? "dark" : "light"
  }, [isDark])

  const setTheme = React.useCallback((t: Theme) => {
    try {
      localStorage.setItem(KEY, t)
    } catch {
      /* ignore */
    }
    setThemeState(t)
  }, [])

  const value = React.useMemo(
    () => ({ theme, isDark, setTheme }),
    [theme, isDark, setTheme]
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export const useTheme = () => React.useContext(Ctx)
