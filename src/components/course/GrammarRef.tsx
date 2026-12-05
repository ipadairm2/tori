import { Fragment } from 'react'
import { Link } from '@tanstack/react-router'
import { EntityPreview } from '@/components/preview/EntityPreview'
import { L } from '@/lib/lang'
import { useGloss, useT } from '@/lib/tori/gloss'
import { formatGrammarPattern, splitGrammarRefs } from '@/lib/tori/grammar-index'
import type { GrammarIndex } from '@/lib/tori/types'

export function GrammarRefChip({
  id,
  index,
  compact = false,
}: {
  id: string
  index: GrammarIndex | null
  compact?: boolean
}) {
  const t = useT()
  const gloss = useGloss()
  if (!index) {
    return (
      <span
        aria-hidden="true"
        className="inline-flex items-center border bg-muted/40 px-2 py-0.5 text-xs text-muted-foreground"
      >
        …
      </span>
    )
  }
  const entry = index[id]
  if (!entry) {
    return (
      <span className="inline-flex items-center border bg-muted/40 px-2 py-0.5 text-xs text-muted-foreground">
        {L('Grammar Point', 'Ngữ pháp')}
      </span>
    )
  }
  const meaning = t(entry.meaning)
  const pattern = formatGrammarPattern(entry.pattern, gloss)
  return (
    <EntityPreview target={{ kind: 'course-grammar', id }}>
      <Link
        to="/course/$chapter"
        params={{ chapter: String(entry.ch) }}
        search={{ tab: 'grammar', item: id }}
        preload={false}
        className="fx inline-flex flex-wrap items-baseline gap-1.5 border bg-background px-2 py-1 text-xs"
      >
        <span lang="ja" className="font-medium text-foreground">
          {pattern}
        </span>
        {!compact && <span className="text-muted-foreground">{meaning}</span>}
        <span className="font-mono text-[11px] text-muted-foreground">
          {L(`Ch.${entry.ch}`, `B.${entry.ch}`)}
        </span>
      </Link>
    </EntityPreview>
  )
}

export function GrammarText({
  text,
  index,
}: {
  text: string
  index: GrammarIndex | null
}) {
  const gloss = useGloss()
  const parts = splitGrammarRefs(text)
  if (parts.length === 0) return null
  if (parts.length === 1 && parts[0].kind === 'text') return <>{parts[0].value}</>
  return (
    <>
      {parts.map((part, i) => {
        if (part.kind === 'text') {
          return <Fragment key={i}>{part.value}</Fragment>
        }
        if (!index) {
          return (
            <span key={i} aria-hidden="true" className="text-muted-foreground">
              …
            </span>
          )
        }
        const entry = index[part.id]
        if (!entry) {
          return (
            <span key={i} className="text-muted-foreground">
              {L('Grammar Point', 'Ngữ pháp')}
            </span>
          )
        }
        const pattern = formatGrammarPattern(entry.pattern, gloss)
        return (
          <EntityPreview key={i} target={{ kind: 'course-grammar', id: part.id }}>
            <Link
              to="/course/$chapter"
              params={{ chapter: String(entry.ch) }}
              search={{ tab: 'grammar', item: part.id }}
              preload={false}
              className="inline border-b border-foreground/40 text-foreground transition-colors duration-100 hover:border-foreground hover:bg-muted/60"
            >
              <span lang="ja" className="font-medium">
                {pattern}
              </span>
            </Link>
          </EntityPreview>
        )
      })}
    </>
  )
}
