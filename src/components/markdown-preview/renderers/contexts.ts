import * as React from "react"

export const ImageAssetsContext = React.createContext<{
  assets: Record<string, string>
  resolveAssetUrl?: (src: string) => string | undefined
}>({ assets: {} })

export const TaskToggleContext = React.createContext<
  ((line: number) => void) | undefined
>(undefined)

export const TaskLineContext = React.createContext<number | undefined>(
  undefined
)
