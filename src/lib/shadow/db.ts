/** The shadow library: one IndexedDB store of sessions, on this device only. */
import type { ShadowSession } from './types'

const STORE = 'sessions'
let opened: Promise<IDBDatabase> | null = null

function open(): Promise<IDBDatabase> {
  opened ??= new Promise((resolve, reject) => {
    const req = indexedDB.open('nihongo-mono:shadow', 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' })
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => {
      opened = null // a blocked or failed open may be retried
      reject(req.error)
    }
  })
  return opened
}

async function run<T>(mode: IDBTransactionMode, op: (store: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await open()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode)
    const req = op(tx.objectStore(STORE))
    tx.oncomplete = () => resolve(req.result as T)
    tx.onabort = () => reject(tx.error)
  })
}

export const getSession = (id: string) => run<ShadowSession | undefined>('readonly', (s) => s.get(id))
export const putSession = (session: ShadowSession) => run<IDBValidKey>('readwrite', (s) => s.put(session))
export const deleteSession = (id: string) => run<undefined>('readwrite', (s) => s.delete(id))

// shortcut: loads whole sessions to list them; split a summary store if a big library lists slowly.
export async function listSessions(): Promise<ShadowSession[]> {
  const all = await run<ShadowSession[]>('readonly', (s) => s.getAll())
  return all.sort((a, b) => b.updatedAt - a.updatedAt)
}

/** Local media picked this page load. Files are not stored; after a reload the player asks again. */
export const pickedFiles = new Map<string, File>()
