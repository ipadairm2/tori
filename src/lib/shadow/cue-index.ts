import type { Cue } from './types'

export function activeIndex(cues: Cue[], t: number, last?: number): number {
  if (last !== undefined) {
    for (const i of [last, last + 1]) {
      if (i >= 0 && cues[i]?.start <= t && (i + 1 === cues.length || t < cues[i + 1].start)) return i
    }
  }
  let low = 0
  let high = cues.length
  while (low < high) {
    const mid = Math.floor((low + high) / 2)
    if (cues[mid].start <= t) low = mid + 1
    else high = mid
  }
  return low - 1
}
