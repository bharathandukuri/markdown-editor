import type { Element, ElementContent, Root, RootContent } from "hast"
import { defaultSchema, type Options as SanitizeSchema } from "rehype-sanitize"

/** Allow the HTML people actually write in notes, plus what remark-math / our own renderers need. */
export const sanitizeSchema: SanitizeSchema = {
  ...defaultSchema,
  clobberPrefix: "", // keep ids/hrefs untouched so [text](#heading) and footnote links keep working
  tagNames: [...(defaultSchema.tagNames ?? []), "u", "mark", "kbd", "figure", "figcaption"],
  attributes: {
    ...defaultSchema.attributes,
    code: [["className", /^language-./, "math-inline", "math-display"]],
    span: [...(defaultSchema.attributes?.span ?? []), ["className", "math", "math-inline", "math-display"]],
    div: [...(defaultSchema.attributes?.div ?? []), ["className", "math", "math-display"]],
    img: [...(defaultSchema.attributes?.img ?? []), "width", "height", "align"],
    th: [...(defaultSchema.attributes?.th ?? []), "align"],
    td: [...(defaultSchema.attributes?.td ?? []), "align"],
  },
  protocols: { ...defaultSchema.protocols, src: ["http", "https", "asset", "data"] },
}

export const ALERT_TYPES = ["note", "info", "tip", "success", "important", "question", "warning", "caution", "danger"] as const

const isEl = (n: RootContent | ElementContent): n is Element => n.type === "element"

/** Turns `> [!NOTE] Optional title` blockquotes into data-alert blockquotes (GitHub / Obsidian callouts). */
export function rehypeAlerts() {
  const walk = (node: Root | Element) => {
    if (node.type === "element" && node.tagName === "blockquote") {
      const p = node.children.find(isEl)
      const first = p?.tagName === "p" ? p.children[0] : undefined
      if (p && first?.type === "text") {
        const m = /^\[!(\w+)\][ \t]*([^\n]*)\n?/.exec(first.value)
        const type = m?.[1].toLowerCase()
        if (m && type && (ALERT_TYPES as readonly string[]).includes(type)) {
          first.value = first.value.slice(m[0].length)
          if (!first.value) p.children.shift()
          if (p.children.length === 0) node.children.splice(node.children.indexOf(p), 1)
          node.properties = { ...node.properties, dataAlert: type, dataTitle: m[2] || undefined }
        }
      }
    }
    for (const c of node.children) if (isEl(c)) walk(c)
  }
  return (tree: Root) => walk(tree)
}

/** Tags top-level blocks with their source line, used for editor <-> preview scroll sync. */
export function rehypeBlockLines() {
  return (tree: Root) => {
    for (const c of tree.children) {
      if (isEl(c) && c.position) c.properties = { ...c.properties, dataLine: c.position.start.line }
    }
  }
}

export function hastText(node: Element | ElementContent): string {
  if (node.type === "text") return node.value
  if (node.type === "element") return node.children.map(hastText).join("")
  return ""
}
