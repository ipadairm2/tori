import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  N4_CRAM_STORAGE_KEY,
  countKnownByPrefix,
  loadN4CramState,
  parseN4CramState,
  resetN4CramState,
  setN4CramKnown,
  toggleN4CramKnown,
} from './n4-cram-store'

function createMemoryStorage(): Storage {
  const store = new Map<string, string>()
  return {
    get length() {
      return store.size
    },
    clear: () => store.clear(),
    getItem: (key: string) => store.get(key) ?? null,
    key: (index: number) => [...store.keys()][index] ?? null,
    removeItem: (key: string) => {
      store.delete(key)
    },
    setItem: (key: string, value: string) => {
      store.set(key, value)
    },
  }
}

describe('n4-cram-store', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage())
    resetN4CramState()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('parses empty, corrupt, and valid payloads defensively', () => {
    expect(parseN4CramState(null)).toEqual({ known: {} })
    expect(parseN4CramState('')).toEqual({ known: {} })
    expect(parseN4CramState('{bad json')).toEqual({ known: {} })
    expect(parseN4CramState('[]')).toEqual({ known: {} })
    expect(parseN4CramState('{"known":[]}')).toEqual({ known: {} })
    expect(
      parseN4CramState(JSON.stringify({ known: { 'g:nara': 1, 'k:漢': true, 'v:1': 0, '': 1 } })),
    ).toEqual({ known: { 'g:nara': 1, 'k:漢': 1 } })
  })

  it('toggles, sets, counts by prefix, and resets persisted items', () => {
    toggleN4CramKnown('g:tara')
    toggleN4CramKnown('k:勉')
    setN4CramKnown('v:100', true)
    setN4CramKnown('w:200', true)

    const state = loadN4CramState()
    expect(state.known).toEqual({
      'g:tara': 1,
      'k:勉': 1,
      'v:100': 1,
      'w:200': 1,
    })
    expect(countKnownByPrefix(state.known, 'g:')).toBe(1)
    expect(countKnownByPrefix(state.known, 'k:')).toBe(1)
    expect(countKnownByPrefix(state.known, 'v:')).toBe(1)
    expect(countKnownByPrefix(state.known, 'w:')).toBe(1)

    const raw = localStorage.getItem(N4_CRAM_STORAGE_KEY)
    expect(raw).not.toBeNull()
    expect(parseN4CramState(raw).known).toEqual(state.known)

    toggleN4CramKnown('g:tara')
    expect(loadN4CramState().known['g:tara']).toBeUndefined()

    resetN4CramState()
    expect(loadN4CramState().known).toEqual({})
    expect(localStorage.getItem(N4_CRAM_STORAGE_KEY)).toBeNull()
  })

  it('survives localStorage quota and access errors without throwing', () => {
    const brokenStorage: Storage = {
      length: 0,
      clear: () => {
        throw new Error('blocked')
      },
      getItem: () => {
        throw new Error('blocked')
      },
      key: () => null,
      removeItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('QuotaExceededError')
      },
    }
    vi.stubGlobal('localStorage', brokenStorage)

    expect(() => toggleN4CramKnown('k:駅')).not.toThrow()
    expect(() => setN4CramKnown('g:te-aru', true)).not.toThrow()
    expect(() => resetN4CramState()).not.toThrow()
  })
})
