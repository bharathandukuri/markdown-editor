export type { MarkdownEditorAdapter } from "../types"

export interface TextSelectionRange {
  start: number
  end: number
}

export interface TextEditResult {
  value: string
  selectionStart: number
  selectionEnd: number
}
