"use client"

import { cn } from "cn"
import { GripVerticalIcon } from "lucide-react"
import * as ResizablePrimitive from "react-resizable-panels"

function ResizablePanelGroup({
  className,
  ...props
}: ResizablePrimitive.GroupProps) {
  return (
    <ResizablePrimitive.Group
      data-slot="resizable-panel-group"
      className={cn(
        "flex h-full w-full aria-[orientation=vertical]:flex-col",
        className
      )}
      {...props}
    />
  )
}

function ResizablePanel({ ...props }: ResizablePrimitive.PanelProps) {
  return <ResizablePrimitive.Panel data-slot="resizable-panel" {...props} />
}

function ResizableHandle({
  withHandle,
  className,
  ...props
}: ResizablePrimitive.SeparatorProps & {
  withHandle?: boolean
}) {
  return (
    <ResizablePrimitive.Separator
      data-slot="resizable-handle"
      className={cn(
        "group/handle relative flex w-px items-center justify-center bg-border ring-offset-background transition-colors after:absolute after:inset-y-0 after:left-1/2 after:z-10 after:w-3 after:-translate-x-1/2 hover:bg-primary/60 focus-visible:bg-primary focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-hidden data-[separator=hover]:bg-primary/60 data-[separator=active]:w-0.5 data-[separator=active]:bg-primary aria-[orientation=horizontal]:h-px aria-[orientation=horizontal]:w-full aria-[orientation=horizontal]:data-[separator=active]:h-0.5 aria-[orientation=horizontal]:data-[separator=active]:w-full aria-[orientation=horizontal]:after:left-0 aria-[orientation=horizontal]:after:h-3 aria-[orientation=horizontal]:after:w-full aria-[orientation=horizontal]:after:translate-x-0 aria-[orientation=horizontal]:after:-translate-y-1/2 [&[aria-orientation=horizontal]>div]:rotate-90",
        className
      )}
      {...props}
    >
      {withHandle && (
        <div className="z-20 flex h-7 w-3.5 shrink-0 items-center justify-center rounded-sm border bg-card text-muted-foreground shadow-xs transition-colors group-hover/handle:border-primary/50 group-hover/handle:text-foreground group-data-[separator=hover]/handle:border-primary/50 group-data-[separator=hover]/handle:text-foreground group-data-[separator=active]/handle:border-primary group-data-[separator=active]/handle:bg-primary group-data-[separator=active]/handle:text-primary-foreground">
          <GripVerticalIcon className="size-2.5" />
        </div>
      )}
    </ResizablePrimitive.Separator>
  )
}

export { ResizableHandle, ResizablePanel, ResizablePanelGroup }
