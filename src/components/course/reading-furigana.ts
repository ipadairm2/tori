import { useEffect, useState, useSyncExternalStore } from 'react'
import { toriJson } from '@/lib/tori/loader'
import type { FuriganaSegments } from '@/lib/tori/types'

const STORAGE_KEY = 'nihongo-mono:tori-reading-furigana'
const listeners = new Set<() => void>()

export type ReadingFuriganaMap = Record<string, FuriganaSegments>

export function getReadingFurigana(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== 'off'
  } catch {
    return true
  }
}

export function setReadingFurigana(enabled: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEY, enabled ? 'on' : 'off')
  } catch {
    /* private mode: ignore storage errors */
  }
  listeners.forEach((l) => l())
}

function subscribeFurigana(listener: () => void) {
  listeners.add(listener)
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) listener()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

/** Reading-passage furigana preference (default on), persisted in localStorage. */
export function useReadingFurigana(): boolean {
  return useSyncExternalStore(subscribeFurigana, getReadingFurigana, () => true)
}

/** Lazy-loads ref/reading-furigana.json.gz once when furigana is active. */
export function useReadingFuriganaMap(enabled: boolean): ReadingFuriganaMap | null {
  const [map, setMap] = useState<ReadingFuriganaMap | null>(null)
  useEffect(() => {
    if (!enabled) return
    let alive = true
    toriJson<ReadingFuriganaMap>('ref/reading-furigana.json.gz')
      .then((data) => {
        if (alive) setMap(data)
      })
      .catch(() => {
        /* degrade cleanly to plain text */
      })
    return () => {
      alive = false
    }
  }, [enabled])
  return map
}
