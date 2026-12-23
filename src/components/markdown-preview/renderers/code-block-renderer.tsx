import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockLine,
  CodeBlockTitle,
} from "@/components/ui/code-block"
import { useHighlightedCode } from "@/hooks/use-highlighted-code"
import { cn } from "@/lib/utils"

export interface CodeBlockRendererProps {
  code: string
  language?: string
  lineNumbers?: boolean
  wrap?: boolean
  className?: string
}

export function CodeBlockRenderer({
  code,
  language,
  lineNumbers = true,
  wrap = false,
  className,
}: CodeBlockRendererProps) {
  const lines = useHighlightedCode(code, language ?? "")

  return (
    <CodeBlock className={cn("font-sans", className)}>
      {language ? (
        <CodeBlockHeader>
          <CodeBlockTitle className="font-mono text-xs text-muted-foreground">
            {language}
          </CodeBlockTitle>
          <CodeBlockActions>
            <CodeBlockCopyButton value={code} />
          </CodeBlockActions>
        </CodeBlockHeader>
      ) : (
        <CodeBlockActions>
          <CodeBlockCopyButton value={code} />
        </CodeBlockActions>
      )}
      <CodeBlockContent
        lineNumbers={lineNumbers}
        wrap={wrap}
        className="text-[13px] leading-relaxed"
      >
        {lines.map((line, index) => (
          <CodeBlockLine key={index}>{line}</CodeBlockLine>
        ))}
      </CodeBlockContent>
    </CodeBlock>
  )
}
