"use client"

import * as React from "react"
import { Link as LinkIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export interface LinkDialogProps {
  open?: boolean
  isOpen?: boolean
  onOpenChange?: (open: boolean) => void
  onClose?: () => void
  onSubmit: (linkMarkdown: string) => void
  initialText?: string
}

function LinkDialogForm({
  onClose,
  onSubmit,
  initialText,
}: {
  onClose: () => void
  onSubmit: (linkMarkdown: string) => void
  initialText: string
}) {
  const [url, setUrl] = React.useState("")
  const [text, setText] = React.useState(initialText)
  const [title, setTitle] = React.useState("")
  const [error, setError] = React.useState<string | null>(null)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const cleanUrl = url.trim()
    if (!cleanUrl) {
      setError("Please enter a valid URL.")
      return
    }

    const displayText = (text.trim() || cleanUrl)
      .replace(/[\r\n]+/g, " ")
      .replace(/([[\]])/g, "\\$1")
    const titlePart = title.trim()
      ? ` "${title.trim().replace(/"/g, '\\"')}"`
      : ""
    onSubmit(`[${displayText}](${cleanUrl}${titlePart})`)
    onClose()
  }

  return (
    <DialogContent className="sm:max-w-md">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2 text-sm font-semibold">
          <LinkIcon className="h-4 w-4 text-primary" />
          Insert Hyperlink
        </DialogTitle>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="space-y-4 py-2">
        <div className="space-y-1.5">
          <Label htmlFor="link-url" className="text-xs font-semibold">
            URL <span className="text-destructive">*</span>
          </Label>
          <Input
            id="link-url"
            type="text"
            placeholder="https://example.com"
            value={url}
            onChange={(e) => {
              setUrl(e.target.value)
              if (error) setError(null)
            }}
            autoFocus
            className="text-xs"
          />
          {error && (
            <p className="text-xs text-destructive" role="alert">
              {error}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="link-text" className="text-xs font-semibold">
            Text to Display
          </Label>
          <Input
            id="link-text"
            type="text"
            placeholder="Descriptive anchor text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="text-xs"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="link-title" className="text-xs font-semibold">
            Tooltip / Title (Optional)
          </Label>
          <Input
            id="link-title"
            type="text"
            placeholder="Hover tooltip text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="text-xs"
          />
        </div>

        <DialogFooter className="pt-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            className="text-xs"
          >
            Cancel
          </Button>
          <Button type="submit" size="sm" className="text-xs">
            Insert Link
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  )
}

export function LinkDialog({
  open,
  isOpen,
  onOpenChange,
  onClose,
  onSubmit,
  initialText = "",
}: LinkDialogProps) {
  const resolvedOpen = open ?? isOpen ?? false
  const close = () => {
    onOpenChange?.(false)
    onClose?.()
  }

  return (
    <Dialog
      open={resolvedOpen}
      onOpenChange={(next) => {
        onOpenChange?.(next)
        if (!next) onClose?.()
      }}
    >
      {resolvedOpen && (
        <LinkDialogForm
          onClose={close}
          onSubmit={onSubmit}
          initialText={initialText}
        />
      )}
    </Dialog>
  )
}
