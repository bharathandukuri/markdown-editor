# Offline Markdown Editor

A fast, offline-first Markdown notebook and split-pane editor built with **React 19**, **CodeMirror 6**, **shadcn/typeset**, **KaTeX**, **Mermaid**, and **shadcn/ui** — compiled into a single self-contained HTML bundle.

Its core **Image Editor** and **Markdown Editor** blocks are also published as reusable components via the **[`bharath-ui`](https://bharath-ui.vercel.app)** shadcn registry.

## Features

- **CodeMirror 6 Editor**: Lightweight editing with line numbers, active-line highlighting, search, fold gutters, and editor-scoped formatting shortcuts.
- **shadcn/typeset Preview**: Clean typographic rendering using Geist and Geist Mono, with GFM tables, interactive task checkboxes, footnotes, and GitHub-style callouts (`[!NOTE]`, `[!TIP]`, `[!WARNING]`, etc.).
- **Syntax Highlighting & Diagrams**: Fenced code blocks rendered with line numbers and copy controls, LaTeX math via **KaTeX**, and flowcharts/diagrams via **Mermaid** with click-to-expand view.
- **Built-in Image Editor**: Drag, drop, or clipboard-paste images straight into a canvas cropper supporting **Free**, **1:1**, **4:3**, **16:9**, and **Custom (W:H)** aspect ratios, 90° rotation, horizontal/vertical flips, and alt-text editing.
- **Offline Assets & Export**:
  - Images are tracked and embedded automatically into notes and `.md` exports.
  - **Save as .md** (`Ctrl/Cmd+S`) / **Save .md as...** (`Ctrl/Cmd+Shift+S`)
  - **Save as PDF** (`Alt+P`) with clean print CSS (minimal page numbers only)
  - Full JSON library export/import in **Settings** (`localStorage` backed)
- **Command Palette & Navigation**: `Ctrl/Cmd+P` quick switcher using shadcn `Command` to jump across notes or trigger actions, resizable split panes, sidebar note/outline tabs, Focus mode, and Light/Dark/System themes.

## Reusable Registry Components

The editor toolbar, preview, image cropper, code blocks, and Mermaid renderer are installed cleanly from the `@bharath-ui` shadcn registry configured in [`components.json`](./components.json):

```bash
npx shadcn@latest add @bharath-ui/markdown-toolbar @bharath-ui/markdown-preview @bharath-ui/image-editor @bharath-ui/code-block @bharath-ui/mermaid-renderer
```

Browse interactive documentation, live previews, and API references at **[bharath-ui.vercel.app](https://bharath-ui.vercel.app)**.

## Local Development

```bash
npm install
npm run dev
```

Available scripts:

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Vite development server |
| `npm run typecheck` | Run TypeScript type checking (`tsc -b --noEmit`) |
| `npm run build` | Build single-file offline bundle (`dist/index.html`) |

## Keyboard Shortcuts (Inside Editor)

| Action | Shortcut |
| :--- | :--- |
| Bold / Italic / Underline | `Ctrl/Cmd+B` / `I` / `U` |
| Strikethrough | `Ctrl/Cmd+Shift+X` |
| Heading 1 / 2 / 3 | `Ctrl/Cmd+Alt+1` / `2` / `3` |
| Inline Code / Fenced Code Block | `Ctrl/Cmd+Alt+C` / `Ctrl/Cmd+Alt+Shift+C` |
| Inline Math / Block Math | `Ctrl/Cmd+Alt+M` / `Ctrl/Cmd+Alt+Shift+M` |
| Insert Link / Insert Image | `Ctrl/Cmd+K` / `Ctrl/Cmd+Alt+I` |
| Bullet / Numbered List | `Ctrl/Cmd+Alt+U` / `O` |
| Quote / Table / Divider | `Ctrl/Cmd+Alt+Q` / `T` / `D` |
| Save `.md` | `Ctrl/Cmd+S` |
| Command Palette | `Ctrl/Cmd+P` |

## Stack

- **Framework**: React 19, TypeScript, Vite (`vite-plugin-singlefile`)
- **UI & Styling**: Tailwind CSS v4, shadcn/ui (`@base-ui/react`), `shadcn/typeset`, Sonner
- **Editor & Rendering**: CodeMirror 6, `react-markdown`, `remark-gfm`, `remark-math`, `rehype-katex`, `rehype-sanitize`, Shiki, Mermaid
