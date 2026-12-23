import "./index.css"
import * as React from "react"
import { createRoot } from "react-dom/client"
import { SettingsProvider } from "@/components/settings"
import { ThemeProvider } from "@/components/theme-provider"
import { Toaster } from "@/components/ui/sonner"
import { App } from "./app"

// Wait for the bundled fonts so Monaco measures glyph widths correctly
const fonts = Promise.all([
  document.fonts.load('400 14px "Geist Mono Variable"'),
  document.fonts.load('400 14px "Geist Variable"'),
  document.fonts.load('400 16px "Newsreader Variable"'),
]).catch(() => undefined)

void fonts.then(() =>
  createRoot(document.getElementById("root")!).render(
    <React.StrictMode>
      <ThemeProvider>
        <SettingsProvider>
          <App />
          <Toaster />
        </SettingsProvider>
      </ThemeProvider>
    </React.StrictMode>
  )
)
