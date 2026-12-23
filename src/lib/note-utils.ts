const stripMd = (s: string) =>
  s
    .replace(/^\s{0,3}(#{1,6}|>+|[-*+]|\d+[.)])\s+(\[[ xX]\]\s+)?/, "")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[*_`~]|<[^>]+>/g, "")
    .trim()

export function noteTitle(content: string): string {
  let inFence = false
  for (const raw of content.split("\n")) {
    if (raw.trim().startsWith("```")) { inFence = !inFence; continue }
    if (inFence) continue
    const t = stripMd(raw)
    if (t) return t.slice(0, 90)
  }
  return "Untitled"
}

export function noteSnippet(content: string, query = ""): string {
  const plain = content.split("\n").map(stripMd).filter(Boolean)
  const q = query.trim().toLowerCase()
  if (q) {
    const hit = plain.find((l, i) => i > 0 && l.toLowerCase().includes(q))
    if (hit) {
      const at = hit.toLowerCase().indexOf(q)
      return (at > 40 ? "…" : "") + hit.slice(Math.max(0, at - 40), at + 100)
    }
  }
  return plain.slice(1, 4).join(" ").slice(0, 140)
}

export interface OutlineItem { level: number; text: string; line: number }

export function extractOutline(content: string): OutlineItem[] {
  const out: OutlineItem[] = []
  let inFence = false
  content.split("\n").forEach((raw, i) => {
    if (/^\s{0,3}(```|~~~)/.test(raw)) { inFence = !inFence; return }
    if (inFence) return
    const m = /^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/.exec(raw)
    if (m) out.push({ level: m[1].length, text: stripMd(m[2]) || m[2], line: i + 1 })
  })
  return out
}

export function relativeTime(ts: number, now = Date.now()): string {
  const s = Math.max(0, (now - ts) / 1000)
  if (s < 45) return "Just now"
  if (s < 3600) return `${Math.round(s / 60)}m ago`
  if (s < 86400) return `${Math.round(s / 3600)}h ago`
  const d = new Date(ts)
  if (s < 86400 * 2) return "Yesterday"
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", ...(s > 86400 * 300 ? { year: "numeric" } : {}) })
}

export const slugifyFileName = (title: string) =>
  (title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "note") + ".md"
