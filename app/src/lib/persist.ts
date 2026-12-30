import type { Dataset } from './data'

// The app keeps the session in IndexedDB so a page refresh does not lose the
// imported datasets, the active dataset or the history lines.
// Two copies are kept: the current session and a backup of the previous good
// save. If a save ever fails halfway, the backup can still be restored.
const DB_NAME = 'exploredata'
const STORE = 'session'
const KEY = 'current'
const BACKUP_KEY = 'current-backup'

export type SavedState = { datasets: Dataset[]; activeId: string; history: string[]; tab?: string; savedAt?: number }

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => { req.result.createObjectStore(STORE) }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function getKey(db: IDBDatabase, key: string): Promise<SavedState | undefined> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly')
    const req = tx.objectStore(STORE).get(key)
    req.onsuccess = () => resolve(req.result as SavedState | undefined)
    req.onerror = () => reject(req.error)
  })
}

export async function loadState(): Promise<SavedState | null> {
  try {
    const db = await openDb()
    const saved = (await getKey(db, KEY)) || (await getKey(db, BACKUP_KEY))
    db.close()
    if (!saved || !Array.isArray(saved.datasets)) return null
    // Ignore broken entries so a bad saved copy cannot crash the page.
    const datasets = saved.datasets.filter((d: any) => d && typeof d.id === 'string' && typeof d.name === 'string' && Array.isArray(d.rows) && Array.isArray(d.columns))
      .map((d: any) => ({ ...d, version: typeof d.version === 'number' ? d.version : 1 }))
    if (!datasets.length) return null
    return {
      ...saved,
      datasets,
      activeId: typeof saved.activeId === 'string' ? saved.activeId : '',
      history: Array.isArray(saved.history) ? saved.history.filter((x: any) => typeof x === 'string') : [],
    }
  } catch {
    return null
  }
}

// Returns null on success, or a short reason when the save failed.
// Retries twice, and copies the previous good session to the backup key
// before overwriting, so data is never lost by a failed save.
export async function saveState(state: SavedState, attempt = 0): Promise<string | null> {
  let db: IDBDatabase | null = null
  try {
    db = await openDb()
    const toSave: SavedState = { ...state, savedAt: Date.now() }
    const previous = await getKey(db, KEY).catch(() => undefined)
    await new Promise<void>((resolve, reject) => {
      const tx = db!.transaction(STORE, 'readwrite')
      const store = tx.objectStore(STORE)
      if (previous) store.put(previous, BACKUP_KEY)
      store.put(toSave, KEY)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error || new Error('save aborted'))
    })
    db.close()
    return null
  } catch (e: any) {
    try { db?.close() } catch {}
    if (attempt < 2) return saveState(state, attempt + 1)
    if (e?.name === 'QuotaExceededError' || /quota/i.test(String(e?.message || e?.name || ''))) return 'Browser storage is full, so this session cannot be saved. Download your data as CSV to keep a copy.'
    return 'The browser blocked saving this session. Download your data as CSV to keep a copy.'
  }
}

// Remove the saved copy. The open data in the page is not touched here.
export async function clearState(): Promise<boolean> {
  try {
    const db = await openDb()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite')
      const store = tx.objectStore(STORE)
      store.delete(KEY)
      store.delete(BACKUP_KEY)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error || new Error('delete aborted'))
    })
    db.close()
    return true
  } catch {
    return false
  }
}

// Ask the browser to protect this site's storage from automatic clearing,
// and report how much space is used/available. Best-effort only.
export async function reinforceStorage(): Promise<{ granted: boolean; usageMb: number | null; quotaMb: number | null }> {
  let granted = false
  let usageMb: number | null = null
  let quotaMb: number | null = null
  try {
    if (navigator.storage?.persist) granted = await navigator.storage.persist()
  } catch {}
  try {
    const est = await navigator.storage?.estimate?.()
    if (est) {
      usageMb = typeof est.usage === 'number' ? Math.round((est.usage / 1048576) * 10) / 10 : null
      quotaMb = typeof est.quota === 'number' ? Math.round((est.quota / 1048576) * 10) / 10 : null
    }
  } catch {}
  return { granted, usageMb, quotaMb }
}