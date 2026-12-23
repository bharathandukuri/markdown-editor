import * as React from "react"

/** id -> data URI for images embedded in the document. */
export const ImageAssetsContext = React.createContext<Record<string, string>>({})
/** Called with the 1-based source line of a task-list item when its checkbox is clicked. */
export const TaskToggleContext = React.createContext<((line: number) => void) | undefined>(undefined)
export const TaskLineContext = React.createContext<number | undefined>(undefined)
