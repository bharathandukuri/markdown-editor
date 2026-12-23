import path from "node:path"
import { defineConfig, type Plugin } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
import { viteSingleFile } from "vite-plugin-singlefile"

// KaTeX ships every font in woff2 + woff + ttf. Modern browsers only need woff2,
// so drop the other two before they get base64-inlined (cuts ~2/3 of the font weight).
const katexWoff2Only = (): Plugin => ({
  name: "katex-woff2-only",
  enforce: "pre",
  transform(code, id) {
    if (!id.includes("katex") || !id.endsWith(".css")) return null
    return code.replace(/,url\([^)]*\.woff\)\s*format\("woff"\)/g, "").replace(/,url\([^)]*\.ttf\)\s*format\("truetype"\)/g, "")
  },
})

export default defineConfig({
  plugins: [katexWoff2Only(), react(), tailwindcss(), viteSingleFile()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
    },
  },
  build: {
    target: "es2022",
    assetsInlineLimit: 100_000_000, // inline fonts (KaTeX, codicons) into the HTML
    chunkSizeWarningLimit: 100_000,
    cssCodeSplit: false,
  },
})
