import { useId, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { GrammarRefChip, GrammarText } from '@/components/course/GrammarRef'
import { RubyPair } from '@/components/course/ReadingFurigana'
import { EntityPreview } from '@/components/preview/EntityPreview'
import { Badge } from '@/components/ui/badge'
import { L } from '@/lib/lang'
import { useGloss, useT } from '@/lib/tori/gloss'
import { formatGrammarPattern, useGrammarIndex } from '@/lib/tori/grammar-index'
import type { GrammarIndex, GrammarPoint, SentenceBreakdownData } from '@/lib/tori/types'
import { cn } from '@/lib/utils'

export function GrammarIdChip({
  id,
  chapter,
  shardGrammar,
  grammarIndex,
}: {
  id: string
  chapter: number
  shardGrammar: ReadonlyMap<string, GrammarPoint>
  grammarIndex?: GrammarIndex | null
}) {
  const t = useT()
  const gloss = useGloss()
  const loadedIndex = useGrammarIndex()
  const index = grammarIndex !== undefined ? grammarIndex : loadedIndex
  const point = shardGrammar.get(id)
  if (!point) {
    return <GrammarRefChip id={id} index={index} />
  }
  return (
    <EntityPreview target={{ kind: 'course-grammar', id }}>
      <Link
        to="/course/$chapter"
        params={{ chapter: String(chapter) }}
        search={{ tab: 'grammar', item: id }}
        preload={false}
        className="fx inline-flex flex-wrap items-baseline gap-1.5 rounded-md border bg-background px-2 py-1 text-xs"
      >
        <span lang="ja" className="font-medium text-foreground">
          {formatGrammarPattern(point.pattern, gloss)}
        </span>
        <span className="text-muted-foreground">{t(point.meaning)}</span>
      </Link>
    </EntityPreview>
  )
}

export function SentenceBreakdown({
  data,
  chapter,
  shardGrammar,
  grammarIndex,
  showSentence = false,
}: {
  data: SentenceBreakdownData
  chapter: number
  shardGrammar: ReadonlyMap<string, GrammarPoint>
  grammarIndex?: GrammarIndex | null
  showSentence?: boolean
}) {
  const t = useT()
  const loadedIndex = useGrammarIndex()
  const index = grammarIndex !== undefined ? grammarIndex : loadedIndex
  const [selected, setSelected] = useState<number | null>(null)
  const detailId = useId()
  const activeChunk = selected !== null ? data.chunks[selected] : undefined

  return (
    <div className="mt-3 space-y-3 border-t pt-3">
      {showSentence && (
        <div className="space-y-1">
          <div lang="ja" className="text-base font-medium break-words">
            {data.sentence}
          </div>
          <p className="text-sm text-muted-foreground">{t(data.translation)}</p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span className="font-medium text-foreground">{L('Phrase Breakdown', 'Phân tích cụm từ')}</span>
        <span>{L('Select a phrase for details.', 'Chọn một cụm từ để xem chi tiết.')}</span>
      </div>

      <div className="flex flex-wrap items-stretch gap-2">
        {data.chunks.map((chunk, index) => {
          const isGrammar = Boolean(chunk.grammarIds?.length)
          const isVocab = Boolean(chunk.words?.length)
          const isActive = selected === index
          return (
            <button
              key={index}
              type="button"
              aria-expanded={isActive}
              aria-controls={detailId}
              onClick={() => setSelected(isActive ? null : index)}
              className={cn(
                'max-w-full rounded-md border px-2.5 py-2 text-left transition-colors duration-100',
                isActive
                  ? 'border-primary/60 bg-primary/5'
                  : 'bg-background hover:bg-muted/60',
              )}
            >
              <span
                lang="ja"
                className={cn(
                  'block border-b-2 pb-1 text-sm font-medium break-words',
                  isGrammar
                    ? 'border-primary'
                    : isVocab
                      ? 'border-foreground/50'
                      : 'border-border',
                )}
              >
                {chunk.text}
              </span>
              <span className="mt-1 block text-xs text-muted-foreground break-words">
                {t(chunk.label)}
              </span>
              <span className="mt-0.5 block text-[11px] text-muted-foreground/80">
                {isGrammar
                  ? L('Grammar', 'Ngữ pháp')
                  : isVocab
                    ? L('Vocabulary', 'Từ vựng')
                    : L('Structure', 'Cấu trúc')}
              </span>
            </button>
          )
        })}
      </div>

      <div id={detailId} aria-live="polite">
        {activeChunk && (
          <div className="space-y-3 rounded-md border bg-background p-3 text-sm leading-relaxed">
            <div>
              <div lang="ja" className="font-medium">
                {activeChunk.text}
              </div>
              <p className="mt-1 text-muted-foreground">
                <GrammarText text={t(activeChunk.detail)} index={index} />
              </p>
            </div>

            {activeChunk.grammarIds && activeChunk.grammarIds.length > 0 && (
              <div className="space-y-1.5 border-l-2 border-primary/50 pl-3">
                <div className="text-xs font-medium text-muted-foreground">
                  {L('Grammar in This Phrase', 'Ngữ pháp trong cụm')}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {activeChunk.grammarIds.map((id) => (
                    <GrammarIdChip
                      key={id}
                      id={id}
                      chapter={chapter}
                      shardGrammar={shardGrammar}
                      grammarIndex={index}
                    />
                  ))}
                </div>
              </div>
            )}

            {activeChunk.words && activeChunk.words.length > 0 && (
              <div className="space-y-1.5 border-l-2 border-border pl-3">
                <div className="text-xs font-medium text-muted-foreground">
                  {L('Words in Context', 'Từ vựng trong câu')}
                </div>
                <ul className="space-y-1.5">
                  {activeChunk.words.map((word) => (
                    <li key={`${word.text}-${word.kana}`} className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <RubyPair kanji={word.text} kana={word.kana} className="font-medium" />
                      <span className="text-muted-foreground">{t(word.meaning)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>

      {data.together && (
        <details className="text-sm">
          <summary className="py-1 font-medium text-muted-foreground hover:text-foreground">
            {L('How It Fits Together', 'Cách ghép câu')}
          </summary>
          <p className="mt-1 leading-relaxed text-muted-foreground">
            <GrammarText text={t(data.together)} index={index} />
          </p>
        </details>
      )}
    </div>
  )
}

export function BreakdownBadge() {
  return (
    <Badge variant="outline" className="rounded-md px-1.5 py-0 text-[10px] font-normal">
      {L('Breakdown', 'Phân tích')}
    </Badge>
  )
}
