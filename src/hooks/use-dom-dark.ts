"use client"

import * as React from "react"

/**
 * Observes `<html class="dark">` without requiring any external ThemeProvider.
 */
export function useDomDark(mode: "light" | "dark" | "auto" = "auto"): boolean {
  const [domDark, setDomDark] = React.useState(false)

  React.useEffect(() => {
    if (mode !== "auto" || typeof document === "undefined") return
    const el = document.documentElement
    const sync = () => setDomDark(el.classList.contains("dark"))
    sync()
    const observer = new MutationObserver(sync)
    observer.observe(el, { attributes: true, attributeFilter: ["class"] })
    return () => observer.disconnect()
  }, [mode])

  if (mode === "dark") return true
  if (mode === "light") return false
  return domDark
}
