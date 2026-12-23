import type { UploadedImage } from "@/components/markdown-toolbar"

/** Notes library in IndexedDB. Images live in their own store so listing notes stays light. */
export interface NoteRecord {
  id: string
  content: string
  createdAt: number
  updatedAt: number
  pinned: boolean
}
export interface LibraryFile {
  app: "offline-md-editor"
  version: 1
  notes: (NoteRecord & { images: UploadedImage[] })[]
}

const DB = "offline-md-editor"
let dbp: Promise<IDBDatabase> | null = null

function db(): Promise<IDBDatabase> {
  dbp ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 2)
    req.onupgradeneeded = () => {
      for (const name of ["kv", "notes", "images"]) {
        if (!req.result.objectStoreNames.contains(name)) {
          req.result.createObjectStore(name, name === "kv" ? undefined : { keyPath: "id" })
        }
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  return dbp
}

async function tx<T>(stores: string[], mode: IDBTransactionMode, fn: (t: IDBTransaction) => IDBRequest<T> | void): Promise<T> {
  const d = await db()
  return new Promise<T>((resolve, reject) => {
    const t = d.transaction(stores, mode)
    const req = fn(t)
    t.oncomplete = () => resolve(req ? (req.result as T) : (undefined as T))
    t.onerror = () => reject(t.error)
    t.onabort = () => reject(t.error)
  })
}

const safe = async <T>(fallback: T, fn: () => Promise<T>): Promise<T> => {
  try {
    return await fn()
  } catch {
    return fallback // storage unavailable (private mode…) — the app keeps working in memory
  }
}

export const listNotes = () => safe<NoteRecord[]>([], () => tx(["notes"], "readonly", (t) => t.objectStore("notes").getAll()))
export const putNote = (n: NoteRecord) => safe(undefined, () => tx(["notes"], "readwrite", (t) => void t.objectStore("notes").put(n)))
export const getImages = (id: string) =>
  safe<UploadedImage[]>([], async () => {
    const row = await tx<{ images: UploadedImage[] } | undefined>(["images"], "readonly", (t) => t.objectStore("images").get(id))
    return row?.images ?? []
  })
export const putImages = (id: string, images: UploadedImage[]) =>
  safe(undefined, () => tx(["images"], "readwrite", (t) => void t.objectStore("images").put({ id, images })))
export const deleteNote = (id: string) =>
  safe(undefined, () =>
    tx(["notes", "images"], "readwrite", (t) => {
      t.objectStore("notes").delete(id)
      t.objectStore("images").delete(id)
    })
  )

/** Draft saved by the first (single-document) version of the editor, if any. */
export async function takeLegacyDraft(): Promise<{ content: string; images: UploadedImage[] } | null> {
  return safe(null, async () => {
    const draft = await tx<{ value?: { content: string; uploadedImages: UploadedImage[] } } | undefined>(["kv"], "readonly", (t) => t.objectStore("kv").get("draft"))
    if (!draft?.value) return null
    await tx(["kv"], "readwrite", (t) => void t.objectStore("kv").delete("draft"))
    return draft.value.content.trim() || draft.value.uploadedImages.length
      ? { content: draft.value.content, images: draft.value.uploadedImages }
      : null
  })
}

export async function exportLibrary(notes: NoteRecord[]): Promise<LibraryFile> {
  const withImages = await Promise.all(notes.map(async (n) => ({ ...n, images: await getImages(n.id) })))
  return { app: "offline-md-editor", version: 1, notes: withImages }
}

export function isLibraryFile(x: unknown): x is LibraryFile {
  return !!x && typeof x === "object" && (x as LibraryFile).app === "offline-md-editor" && Array.isArray((x as LibraryFile).notes)
}
