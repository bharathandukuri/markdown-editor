import * as React from "react"
import { loadHighlighter } from "@/lib/highlighter"

export function useHighlightedCode(
  value: string,
  language: string,
  themes?: { light: string; dark: string }
) {
  const code = value.endsWith("\n") ? value.slice(0, -1) : value
  const lightTheme = themes?.light ?? "github-light"
  const darkTheme = themes?.dark ?? "github-dark"

  const [loaded, setLoaded] = React.useState<{
    key: string
    highlighter: Awaited<ReturnType<typeof loadHighlighter>>
  } | null>(null)

  const key = `${language}:${lightTheme}:${darkTheme}`
  const highlighter = loaded?.key === key ? loaded.highlighter : null

  React.useEffect(() => {
    let cancelled = false

    loadHighlighter(language, { light: lightTheme, dark: darkTheme })
      .then((next) => {
        if (!cancelled) {
          setLoaded({ key, highlighter: next })
        }
      })
      .catch(() => {})

    return () => {
      cancelled = true
    }
  }, [key, language, lightTheme, darkTheme])

  return React.useMemo(() => {
    if (!highlighter) {
      return code.split("\n")
    }
    return highlighter.highlight(code).lines
  }, [code, highlighter])
}
