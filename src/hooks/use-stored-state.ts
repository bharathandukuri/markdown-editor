import * as React from "react"

export function useStoredState<T extends string | boolean>(
  key: string,
  initial: T
): [T, (next: T) => void] {
  const [value, setValue] = React.useState<T>(() => {
    try {
      const raw = localStorage.getItem(key)
      if (raw === null) return initial
      return (typeof initial === "boolean" ? raw === "true" : raw) as T
    } catch {
      return initial
    }
  })

  const update = React.useCallback(
    (next: T) => {
      setValue(next)
      try {
        localStorage.setItem(key, String(next))
      } catch {
        /* ignore */
      }
    },
    [key]
  )

  return [value, update]
}
