import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { HanVietTag } from '@/components/kanji/KanjiMeaning'
import { StrokeOrder } from '@/components/kanji/StrokeOrder'
import { EntityPreview } from '@/components/preview/EntityPreview'
import { findKanjiChars } from '@/lib/data/loader'
import type { KanjiEntry } from '@/lib/data/types'
import { L } from '@/lib/lang'
import { useGloss } from '@/lib/tori/gloss'
import { LevelBadge } from './VerbBadges'

export function KanjiBreakdown({ chars }: { chars: string[] }) {
  const gloss = useGloss()
  const [kanji, setKanji] = useState<Record<string, KanjiEntry> | null>(null)
  useEffect(() => {
    let alive = true
    findKanjiChars(chars).then((k) => {
      if (alive) setKanji(k)
    })
    return () => {
      alive = false
    }
  }, [chars])

  if (chars.length === 0) return null
  if (!kanji) {
    return <div className="py-4 text-sm text-muted-foreground">{L('Loading kanji…', 'Đang tải Kanji…')}</div>
  }

  const entries = chars.map((c) => kanji[c]).filter(Boolean)
  if (entries.length === 0) return null

  return (
    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
      {entries.map((entry) => (
        <EntityPreview
          key={entry.char}
          target={{ kind: 'kanji', char: entry.char, prefill: entry }}
        >
          <Link
            to="/kanji/$char"
            params={{ char: entry.char }}
            className="fx block rounded-md border p-3"
          >
            <div className="flex gap-3">
              <span lang="ja" className="text-4xl leading-none">
                {entry.char}
              </span>
              <div className="min-w-0 text-base">
                <div className="flex flex-wrap items-center gap-1.5">
                  {gloss === 'vi' && entry.hv && <HanVietTag hv={entry.hv} />}
                  <span className="font-medium">{entry.meanings.slice(0, 3).join(', ')}</span>
                  {entry.jlpt && <LevelBadge level={entry.jlpt} />}
                </div>
                <dl lang="ja" className="mt-1.5 space-y-1 text-sm text-muted-foreground">
                  {entry.on.length > 0 && (
                    <div>
                      <dt className="inline">音: </dt>
                      <dd className="inline">{entry.on.slice(0, 4).join('、')}</dd>
                    </div>
                  )}
                  {entry.kun.length > 0 && (
                    <div>
                      <dt className="inline">訓: </dt>
                      <dd className="inline">{entry.kun.slice(0, 4).join('、')}</dd>
                    </div>
                  )}
                </dl>
                <div className="mt-1.5 text-sm text-muted-foreground">
                  {L(`${entry.strokes} strokes`, `${entry.strokes} nét`)}
                  {entry.freq ? L(` · freq #${entry.freq}`, ` · tần suất #${entry.freq}`) : ''}
                  {entry.components && entry.components.length > 1 && (
                    <span lang="ja">
                      {L(' · parts: ', ' · bộ: ')}
                      {entry.components.join(' ')}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <div className="mt-2.5 empty:mt-0">
              <StrokeOrder char={entry.char} frameClass="size-7 rounded-sm" />
            </div>
          </Link>
        </EntityPreview>
      ))}
    </div>
  )
}
