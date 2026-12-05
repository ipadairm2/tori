import { useSyncExternalStore } from 'react'

export const N4_CRAM_STORAGE_KEY = 'nihongo-mono:n4-cram:v1'

export interface N4CramState {
  known: Record<string, 1>
}

const EMPTY_KNOWN: Record<string, 1> = {}
const EMPTY_STATE: N4CramState = { known: EMPTY_KNOWN }

/** Parses persisted JSON defensively; invalid or corrupt input yields an empty map. */
export function parseN4CramState(raw: string | null): N4CramState {
  if (!raw) return EMPTY_STATE
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return EMPTY_STATE
    const candidate = (parsed as { known?: unknown }).known
    if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) return EMPTY_STATE
    const known: Record<string, 1> = {}
    for (const [k, v] of Object.entries(candidate)) {
      if (k && v) known[k] = 1
    }
    return { known }
  } catch {
    return EMPTY_STATE
  }
}

function readRaw(): string | null {
  try {
    return globalThis.localStorage?.getItem(N4_CRAM_STORAGE_KEY) ?? null
  } catch {
    return null
  }
}

function writeState(state: N4CramState): void {
  try {
    if (Object.keys(state.known).length === 0) {
      globalThis.localStorage?.removeItem(N4_CRAM_STORAGE_KEY)
    } else {
      globalThis.localStorage?.setItem(N4_CRAM_STORAGE_KEY, JSON.stringify(state))
    }
  } catch {
    // Quota exceeded or storage blocked — keep in-memory state intact.
  }
}

let cachedRaw: string | null | undefined
let cachedState: N4CramState = EMPTY_STATE
const listeners = new Set<() => void>()

function emit(): void {
  for (const listener of listeners) listener()
}

export function loadN4CramState(): N4CramState {
  const raw = readRaw()
  if (raw !== cachedRaw) {
    cachedRaw = raw
    cachedState = parseN4CramState(raw)
  }
  return cachedState
}

function commit(nextKnown: Record<string, 1>): void {
  const next: N4CramState = { known: nextKnown }
  cachedState = next
  writeState(next)
  // Sync cachedRaw to what storage actually holds (or leave null if blocked)
  const stored = readRaw()
  if (stored !== null || Object.keys(nextKnown).length === 0) {
    cachedRaw = stored
  }
  emit()
}

export function toggleN4CramKnown(key: string): void {
  if (!key) return
  const current = loadN4CramState().known
  const next = { ...current }
  if (next[key]) delete next[key]
  else next[key] = 1
  commit(next)
}

export function setN4CramKnown(key: string, value: boolean): void {
  if (!key) return
  const current = loadN4CramState().known
  const already = Boolean(current[key])
  if (already === value) return
  const next = { ...current }
  if (value) next[key] = 1
  else delete next[key]
  commit(next)
}

export function resetN4CramState(): void {
  if (Object.keys(loadN4CramState().known).length === 0) return
  commit({})
}

export function countKnownByPrefix(known: Record<string, 1>, prefix: string): number {
  let count = 0
  for (const key of Object.keys(known)) {
    if (key.startsWith(prefix)) count++
  }
  return count
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  const onStorage = (event: StorageEvent) => {
    if (event.key === N4_CRAM_STORAGE_KEY || event.key === null) {
      cachedRaw = undefined
      loadN4CramState()
      listener()
    }
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', onStorage)
  }
  return () => {
    listeners.delete(listener)
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', onStorage)
    }
  }
}

function getSnapshot(): Record<string, 1> {
  return loadN4CramState().known
}

function getServerSnapshot(): Record<string, 1> {
  return EMPTY_KNOWN
}

export function useN4CramKnown(): Record<string, 1> {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}
