import type { Lang } from '@/lib/lang'
import type { Cue } from './types'

const timestamp = '(?:(\\d+):)?([0-5]?\\d):([0-5]\\d)[.,](\\d{3})'
const timing = new RegExp(`^${timestamp}\\s+-->\\s+${timestamp}(?:\\s.*)?$`)

function seconds(hours: string | undefined, minutes: string, secs: string, ms: string): number {
  return Number(hours ?? 0) * 3600 + Number(minutes) * 60 + Number(secs) + Number(ms) / 1000
}

export function parseSubtitles(text: string): Cue[] {
  const cues: Cue[] = []
  for (const block of text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split(/\n[ \t]*\n/)) {
    const lines = block.trim().split('\n')
    if (/^(?:WEBVTT|NOTE|STYLE|REGION)(?:\s|$)/.test(lines[0])) continue
    const first = timing.exec(lines[0].trim())
    const match = first ?? timing.exec(lines[1]?.trim() ?? '')
    if (!match) continue
    const start = seconds(match[1], match[2], match[3], match[4])
    const end = seconds(match[5], match[6], match[7], match[8])
    const caption = lines.slice(first ? 1 : 2).join('\n').replace(/<[^>]*>/g, '').trim()
    if (caption && Number.isFinite(end) && start < end) cues.push({ start, end, text: caption })
  }
  cues.sort((a, b) => a.start - b.start)
  return cues.flatMap((cue, i) => {
    const end = Math.min(cue.end, cues[i + 1]?.start ?? cue.end)
    return end > cue.start ? [{ ...cue, end }] : []
  })
}

export function mergeVi(ja: Cue[], vi: Cue[]): Cue[] {
  return ja.map(cue => {
    let best = 0
    let translation: string | undefined
    for (const subtitle of vi) {
      const overlap = Math.min(cue.end, subtitle.end) - Math.max(cue.start, subtitle.start)
      if (overlap > best) {
        best = overlap
        translation = subtitle.text
      }
    }
    return translation === undefined ? cue : { ...cue, vi: translation }
  })
}

/** Indices of cues without a translation in `lang`. */
export function missingTranslations(cues: Cue[], lang: Lang): number[] {
  return cues.flatMap((cue, i) => (cue[lang] ? [] : [i]))
}

/** A copy of `cues` with `texts[k]` stored as the `lang` translation of cue `indices[k]`. */
export function withTranslations(cues: Cue[], lang: Lang, indices: number[], texts: string[]): Cue[] {
  const next = cues.slice()
  indices.forEach((i, k) => {
    next[i] = { ...next[i], [lang]: texts[k] }
  })
  return next
}
