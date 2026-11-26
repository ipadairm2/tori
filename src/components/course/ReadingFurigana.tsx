import { memo } from 'react'
import type { ReadingFuriganaMap } from '@/components/course/reading-furigana'
import { cn } from '@/lib/utils'

/** Renders a reading sentence using pre-segmented furigana when enabled and available. */
export const ReadingText = memo(function ReadingText({
  text,
  map,
  show,
}: {
  text: string
  map: ReadingFuriganaMap | null
  show: boolean
}) {
  const segments = show ? map?.[text] : undefined
  if (!segments) return <>{text}</>
  return (
    <>
      {segments.map((seg, i) =>
        typeof seg === 'string' ? (
          seg
        ) : (
          <ruby key={i}>
            {seg[0]}
            <rt>{seg[1]}</rt>
          </ruby>
        ),
      )}
    </>
  )
})

// CJK ideographs + the 々 iteration mark (part of a kanji run)
const KANJI_RE = /[一-鿿㐀-䶿々]/
const HAS_KANJI_RE = new RegExp(KANJI_RE.source)

interface AlignRun {
  text: string
  isKanji: boolean
}

interface AlignSegment {
  text: string
  reading?: string
}

function splitRuns(text: string): AlignRun[] {
  const runs: AlignRun[] = []
  for (const ch of text) {
    const isKanji = KANJI_RE.test(ch)
    const last = runs[runs.length - 1]
    if (last && last.isKanji === isKanji) {
      last.text += ch
    } else {
      runs.push({ text: ch, isKanji })
    }
  }
  return runs
}

function alignKanjiKana(kanji: string, kana: string): AlignSegment[] | null {
  const runs = splitRuns(kanji)
  const segments: AlignSegment[] = []
  let pos = 0

  for (let i = 0; i < runs.length; i++) {
    const run = runs[i]
    if (!run.isKanji) {
      const idx = kana.indexOf(run.text, pos)
      if (idx === pos) pos += run.text.length
      else if (idx !== -1) pos = idx + run.text.length
      segments.push({ text: run.text })
      continue
    }

    const nextLiteral = runs.slice(i + 1).find((r) => !r.isKanji)
    let end = kana.length
    if (nextLiteral) {
      const idx = kana.indexOf(nextLiteral.text, pos)
      if (idx === -1) return null
      end = idx
    }
    const reading = kana.slice(pos, end)
    segments.push({ text: run.text, reading: reading || undefined })
    pos = end
  }

  return segments
}

const ALIGN_CACHE = new Map<string, AlignSegment[] | null>()

function alignCached(kanji: string, kana: string): AlignSegment[] | null {
  const key = `${kanji}\u0000${kana}`
  let hit = ALIGN_CACHE.get(key)
  if (hit === undefined) {
    hit = alignKanjiKana(kanji, kana)
    ALIGN_CACHE.set(key, hit)
  }
  return hit
}

/**
 * Aligns a Japanese surface string against its kana reading and renders native
 * `<ruby>` furigana. Falls back cleanly to plain Japanese text if the kana is
 * absent, identical, or contains unalignable punctuation.
 */
export const RubyPair = memo(function RubyPair({
  kanji,
  kana,
  className,
}: {
  kanji: string
  kana?: string | null
  className?: string
}) {
  if (!kana || kanji === kana || !HAS_KANJI_RE.test(kanji)) {
    return (
      <span lang="ja" className={className}>
        {kanji || kana || ''}
      </span>
    )
  }

  const segments = alignCached(kanji, kana)
  if (!segments) {
    return (
      <span lang="ja" className={className}>
        {kanji}
      </span>
    )
  }

  return (
    <span lang="ja" className={cn(className)}>
      {segments.map((seg, i) =>
        seg.reading ? (
          <ruby key={i}>
            {seg.text}
            <rt>{seg.reading}</rt>
          </ruby>
        ) : (
          <span key={i}>{seg.text}</span>
        ),
      )}
    </span>
  )
})
