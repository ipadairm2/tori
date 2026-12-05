import { useEffect, useRef, useState, type ReactElement } from 'react'
import { RubyHtml } from '@/components/course/RubyHtml'
import { HanVietTag } from '@/components/kanji/KanjiMeaning'
import { Badge } from '@/components/ui/badge'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card'
import { JaText } from '@/components/ui/ja-text'
import { ExampleJa } from '@/components/verbs/ExampleSentences'
import { Furigana } from '@/components/verbs/Furigana'
import { ClassBadge, LevelBadge, TransBadge } from '@/components/verbs/VerbBadges'
import { PosBadge } from '@/components/vocab/PosBadge'
import type {
  ExampleSentence,
  GrammarEntry,
  KanjiEntry,
  KanjiWordRow,
  VerbEntry,
  VocabEntry,
  WordBase,
} from '@/lib/data/types'
import { L } from '@/lib/lang'
import {
  getCachedPreview,
  getInitialPreview,
  previewTargetKey,
  resolvePreview,
  supportsHoverPreview,
  type PreviewTarget,
  type ResolvedPreview,
  type VerbPreviewForms,
} from '@/lib/preview/resolve'
import { useGloss, type Gloss } from '@/lib/tori/gloss'
import { formatGrammarPattern } from '@/lib/tori/grammar-index'
import type { Bilingual, ChapterMeta, GrammarIndexEntry, GrammarPoint } from '@/lib/tori/types'

export interface EntityPreviewProps {
  target: PreviewTarget
  disabled?: boolean
  side?: 'top' | 'bottom' | 'left' | 'right'
  align?: 'start' | 'center' | 'end'
  children: ReactElement
}

function pickBilingual(text: Bilingual | undefined | null, gloss: Gloss): string {
  if (!text) return ''
  return gloss === 'vi' ? text.vi || text.en : text.en || text.vi
}

function getWordMeanings(entry: WordBase, gloss: Gloss): string[] {
  if (gloss === 'en') {
    if (entry.senses.length > 0) {
      const seen = new Set<string>()
      const out: string[] = []
      for (const s of entry.senses) {
        const line = (s.glossEn ?? s.gloss).slice(0, 2).join('; ').trim()
        if (!line) continue
        const key = line.toLowerCase()
        if (seen.has(key)) continue
        seen.add(key)
        out.push(line)
        if (out.length === 3) break
      }
      if (out.length > 0) return out
    }
    return entry.gloss.slice(0, 3)
  }

  // Vietnamese mode: strict separation (Decision 91) — never display glossEn
  // or untranslated English senses beneath a Vietnamese meaning.
  const viMeaning = entry.vi?.trim() || undefined
  const sensesTranslated = entry.senses.length > 0 && Boolean(entry.senses[0].glossEn)

  if (sensesTranslated) {
    const out: string[] = []
    const seen = new Set<string>()
    const add = (line: string) => {
      const clean = line.trim()
      if (!clean) return
      const key = clean.toLowerCase()
      if (seen.has(key)) return
      seen.add(key)
      out.push(clean)
    }
    if (viMeaning) add(viMeaning)
    for (const s of entry.senses) {
      add(s.gloss.join('; '))
      if (out.length === 3) break
    }
    return out.slice(0, 3)
  }

  if (viMeaning) return [viMeaning]
  return entry.gloss.slice(0, 3)
}

function pickWordExample(
  entry: WordBase,
  gloss: Gloss,
): { example: ExampleSentence; text: string } | null {
  const candidates =
    entry.examples.length > 0 ? entry.examples : entry.senses.flatMap((s) => s.examples)
  for (const ex of candidates) {
    const text = gloss === 'vi' ? ex.vi?.trim() : ex.en?.trim()
    if (text) return { example: ex, text }
  }
  return null
}

function pickGrammarExample(
  entry: GrammarEntry,
  gloss: Gloss,
): { example: ExampleSentence; text: string } | null {
  for (const ex of entry.examples) {
    const text = gloss === 'vi' ? ex.vi?.trim() : ex.en?.trim()
    if (text) return { example: ex, text }
  }
  return null
}

function PreviewFooter({ text }: { text: string }) {
  return (
    <div className="border-t border-border/60 pt-1.5 font-mono text-[11px] text-muted-foreground">
      {text}
    </div>
  )
}

function KanjiPreviewBody({
  entry,
  sampleWords,
  gloss,
}: {
  entry: KanjiEntry
  sampleWords: KanjiWordRow[]
  gloss: Gloss
}) {
  const meaning =
    gloss === 'vi'
      ? entry.vi?.trim() || entry.meanings.join(', ')
      : (entry.meaningsEn ?? entry.meanings).join(', ')

  return (
    <div className="space-y-2.5">
      <div className="flex items-start gap-3">
        <span lang="ja" className="shrink-0 text-3xl leading-none font-normal text-foreground">
          {entry.char}
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {gloss === 'vi' && entry.hv && <HanVietTag hv={entry.hv} />}
            {entry.jlpt && <LevelBadge level={entry.jlpt} />}
            <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
              {L(`${entry.strokes} str.`, `${entry.strokes} nét`)}
              {entry.freq ? ` · #${entry.freq}` : ''}
            </span>
          </div>
          {meaning && (
            <p
              lang={gloss === 'vi' ? 'vi' : 'en'}
              className="line-clamp-2 text-sm leading-snug text-foreground"
            >
              {meaning}
            </p>
          )}
        </div>
      </div>

      {(entry.on.length > 0 || entry.kun.length > 0) && (
        <dl
          lang="ja"
          className="space-y-0.5 border-t border-border/60 pt-2 text-xs text-muted-foreground"
        >
          {entry.on.length > 0 && (
            <div className="truncate">
              <dt className="inline font-medium text-foreground/80">音 </dt>
              <dd className="inline">{entry.on.slice(0, 4).join('、')}</dd>
            </div>
          )}
          {entry.kun.length > 0 && (
            <div className="truncate">
              <dt className="inline font-medium text-foreground/80">訓 </dt>
              <dd className="inline">{entry.kun.slice(0, 4).join('、')}</dd>
            </div>
          )}
        </dl>
      )}

      {sampleWords.length > 0 && (
        <ul className="space-y-1 border-t border-border/60 pt-2">
          {sampleWords.slice(0, 3).map((row) => (
            <li key={`${row[1]}-${row[0]}`} className="flex items-baseline justify-between gap-2">
              <Furigana segments={row[5]} className="shrink-0 text-sm font-medium text-foreground" />
              <span className="min-w-0 truncate text-right text-xs text-muted-foreground">
                {row[4]}
              </span>
            </li>
          ))}
        </ul>
      )}

      <PreviewFooter text={L('Click to open kanji detail', 'Nhấn để mở chi tiết Kanji')} />
    </div>
  )
}

function WordPreviewBody({
  entry,
  verbForms,
  gloss,
}: {
  entry: VerbEntry | VocabEntry
  verbForms?: VerbPreviewForms
  gloss: Gloss
}) {
  const meanings = getWordMeanings(entry, gloss)
  const example = pickWordExample(entry, gloss)
  const isVerb = 'class' in entry

  return (
    <div className="space-y-2.5">
      <div className="space-y-1">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <Furigana
            segments={entry.furigana}
            className="text-xl leading-snug font-medium text-foreground"
          />
          {entry.kanji !== entry.kana && (
            <span lang="ja" className="text-xs text-muted-foreground">
              {entry.kana}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <LevelBadge level={entry.jlpt} />
          {isVerb ? (
            <>
              <ClassBadge cls={entry.class} />
              <TransBadge trans={entry.transitivity} />
            </>
          ) : (
            <PosBadge pos={entry.pos} />
          )}
          {entry.common && (
            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-muted-foreground">
              <span aria-hidden="true" className="inline-block size-1.5 bg-foreground" />
              {L('Common', 'Phổ biến')}
            </span>
          )}
        </div>
      </div>

      {meanings.length === 1 ? (
        <p
          lang={gloss === 'vi' ? 'vi' : 'en'}
          className="line-clamp-2 text-sm leading-snug text-foreground"
        >
          {meanings[0]}
        </p>
      ) : meanings.length > 1 ? (
        <ol
          lang={gloss === 'vi' ? 'vi' : 'en'}
          className="space-y-0.5 text-sm leading-snug text-foreground"
        >
          {meanings.map((m, i) => (
            <li key={i} className="flex gap-1.5">
              <span className="shrink-0 font-mono text-[11px] text-muted-foreground tabular-nums">
                {i + 1}.
              </span>
              <span className="min-w-0 line-clamp-1">{m}</span>
            </li>
          ))}
        </ol>
      ) : null}

      {verbForms && (
        <div className="grid grid-cols-3 divide-x divide-border/60 border border-border/60 bg-muted/30">
          {(
            [
              ['ます', verbForms.polite],
              ['て', verbForms.te],
              ['ない', verbForms.negative],
            ] as const
          ).map(([label, form]) => (
            <div key={label} className="min-w-0 px-2 py-1">
              <div lang="ja" className="font-mono text-[10px] text-muted-foreground">
                {label}
              </div>
              <div
                lang="ja"
                title={form?.kana}
                className="truncate text-xs font-medium text-foreground"
              >
                {form?.kanji ?? '—'}
              </div>
            </div>
          ))}
        </div>
      )}

      {example && (
        <div className="border-t border-border/60 pt-2 text-xs">
          <p className="leading-relaxed text-foreground">
            <ExampleJa example={example.example} />
          </p>
          <p
            lang={gloss === 'vi' ? 'vi' : 'en'}
            className="mt-0.5 line-clamp-2 text-muted-foreground"
          >
            {example.text}
          </p>
        </div>
      )}

      <PreviewFooter text={L('Click to open full entry', 'Nhấn để mở chi tiết')} />
    </div>
  )
}

function GrammarPreviewBody({ entry, gloss }: { entry: GrammarEntry; gloss: Gloss }) {
  const example = pickGrammarExample(entry, gloss)
  return (
    <div className="space-y-2.5">
      <div className="space-y-1">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span lang="ja" className="text-lg leading-snug font-medium text-foreground">
            {entry.title}
          </span>
          {entry.kana !== entry.title && (
            <span lang="ja" className="text-xs text-muted-foreground">
              {entry.kana}
            </span>
          )}
          <LevelBadge level={entry.jlpt} />
        </div>
        <p
          lang={gloss === 'vi' ? 'vi' : 'en'}
          className="line-clamp-2 text-sm leading-snug text-foreground"
        >
          {entry.meaning}
        </p>
      </div>

      {entry.structure.length > 0 && (
        <div className="space-y-1 border-t border-border/60 pt-2">
          {entry.structure.slice(0, 2).map((line, i) => (
            <div
              key={i}
              className="border border-border/60 bg-muted/30 px-2 py-1 font-mono text-xs leading-snug text-foreground"
            >
              <JaText text={line} />
            </div>
          ))}
        </div>
      )}

      {example && (
        <div className="border-t border-border/60 pt-2 text-xs">
          <p className="leading-relaxed text-foreground">
            <ExampleJa example={example.example} />
          </p>
          <p
            lang={gloss === 'vi' ? 'vi' : 'en'}
            className="mt-0.5 line-clamp-2 text-muted-foreground"
          >
            {example.text}
          </p>
        </div>
      )}

      {entry.pitfalls.length > 0 && (
        <p
          lang={gloss === 'vi' ? 'vi' : 'en'}
          className="line-clamp-2 border-l-2 border-foreground/40 pl-2 text-xs text-muted-foreground"
        >
          {entry.pitfalls[0]}
        </p>
      )}

      <PreviewFooter text={L('Click to open grammar reference', 'Nhấn để mở ngữ pháp')} />
    </div>
  )
}

function CourseGrammarPreviewBody({
  entry,
  point,
  gloss,
}: {
  entry: GrammarIndexEntry
  point?: GrammarPoint
  gloss: Gloss
}) {
  const pattern = formatGrammarPattern(entry.pattern, gloss)
  const patternRuby = point?.patternRuby ? formatGrammarPattern(point.patternRuby, gloss) : undefined
  const meaning = pickBilingual(entry.meaning, gloss)
  const rules = point?.formationRules?.slice(0, 2) ?? []
  const ex = point?.richExamples?.[0] ?? point?.examples?.[0]
  const exTranslation = ex ? (gloss === 'vi' ? ex.vi : ex.en).trim() : ''

  return (
    <div className="space-y-2.5">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <RubyHtml
            html={patternRuby}
            fallback={pattern}
            className="text-base leading-snug font-medium text-foreground"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="secondary" className="bg-muted px-1.5 font-medium text-foreground">
            {entry.level}
          </Badge>
          <span className="font-mono text-[11px] text-muted-foreground">
            {L(`Ch. ${entry.ch}`, `B. ${entry.ch}`)}
          </span>
        </div>
        {meaning && (
          <p
            lang={gloss === 'vi' ? 'vi' : 'en'}
            className="line-clamp-2 text-sm leading-snug text-foreground"
          >
            {meaning}
          </p>
        )}
      </div>

      {rules.length > 0 && (
        <div className="space-y-1 border-t border-border/60 pt-2">
          {rules.map((r, i) => {
            const formLabel = formatGrammarPattern(
              (gloss === 'vi' ? r.formVi : r.formEn) ?? r.form,
              gloss,
            )
            const exampleStr = formatGrammarPattern(r.exampleStr, gloss)
            return (
              <div
                key={i}
                className="flex flex-wrap items-baseline justify-between gap-x-2 border border-border/60 bg-muted/30 px-2 py-1 text-xs"
              >
                <span className="font-mono text-foreground">{formLabel}</span>
                {exampleStr && (
                  <span lang="ja" className="text-muted-foreground">
                    {exampleStr}
                  </span>
                )}
              </div>
            )
          })}
        </div>
      )}

      {ex && (
        <div className="border-t border-border/60 pt-2 text-xs">
          <p className="leading-relaxed text-foreground">
            <RubyHtml html={ex.jaRuby} fallback={ex.ja} />
          </p>
          {exTranslation && (
            <p
              lang={gloss === 'vi' ? 'vi' : 'en'}
              className="mt-0.5 line-clamp-2 text-muted-foreground"
            >
              {exTranslation}
            </p>
          )}
        </div>
      )}

      <PreviewFooter
        text={L(`Click to open Chapter ${entry.ch}`, `Nhấn để mở Bài ${entry.ch}`)}
      />
    </div>
  )
}

function ChapterPreviewBody({ meta, gloss }: { meta: ChapterMeta; gloss: Gloss }) {
  const { vocab, grammar, kanji, reading } = meta.counts
  const patterns = meta.preview.map((p) => formatGrammarPattern(p, gloss)).filter(Boolean)

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <span lang="ja" className="text-lg font-medium text-foreground">
          第{meta.chapter}課
        </span>
        <span className="text-sm text-muted-foreground">
          {L(`Chapter ${meta.chapter}`, `Bài ${meta.chapter}`)}
        </span>
        <Badge variant="secondary" className="bg-muted px-1.5 font-medium text-foreground">
          {meta.level}
        </Badge>
      </div>

      {patterns.length > 0 && (
        <p lang="ja" className="line-clamp-2 text-xs leading-relaxed text-foreground">
          {patterns.join(' ・ ')}
        </p>
      )}

      <div className="border-t border-border/60 pt-2 font-mono text-xs text-muted-foreground tabular-nums">
        {L(
          `${vocab} vocab · ${grammar} grammar · ${kanji} kanji${reading > 0 ? ` · ${reading} reading` : ''}`,
          `${vocab} từ · ${grammar} ngữ pháp · ${kanji} Kanji${reading > 0 ? ` · ${reading} bài đọc` : ''}`,
        )}
      </div>

      <PreviewFooter text={L('Click to open chapter', 'Nhấn để mở bài học')} />
    </div>
  )
}

function SectionPreviewBody({
  preview,
}: {
  preview: Extract<ResolvedPreview, { kind: 'section' }>
}) {
  return (
    <div className="space-y-2.5">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-1.5">
          {preview.badge && (
            <span className="border border-border bg-muted/50 px-1.5 py-0.5 font-mono text-[10px] leading-none tracking-wide text-muted-foreground uppercase">
              {preview.badge}
            </span>
          )}
          <span className="text-sm font-semibold text-foreground">{preview.title}</span>
        </div>
        <p className="line-clamp-3 text-xs leading-relaxed text-muted-foreground">
          {preview.summary}
        </p>
      </div>

      {preview.highlights.length > 0 && (
        <ul className="space-y-1 border-t border-border/60 pt-2 text-xs text-foreground">
          {preview.highlights.slice(0, 4).map((item, i) => (
            <li key={i} className="flex items-start gap-1.5">
              <span aria-hidden="true" className="shrink-0 font-mono text-muted-foreground">
                ·
              </span>
              <span className="min-w-0 leading-snug">{item}</span>
            </li>
          ))}
        </ul>
      )}

      <PreviewFooter text={preview.hint ?? L('Click to open', 'Nhấn để mở')} />
    </div>
  )
}

/** Pure preview card body for any resolved entity. */
export function EntityPreviewBody({ preview }: { preview: ResolvedPreview }) {
  const gloss = useGloss()
  switch (preview.kind) {
    case 'kanji':
      return (
        <KanjiPreviewBody
          entry={preview.entry}
          sampleWords={preview.sampleWords}
          gloss={gloss}
        />
      )
    case 'verb':
      return <WordPreviewBody entry={preview.entry} verbForms={preview.forms} gloss={gloss} />
    case 'vocab':
      return <WordPreviewBody entry={preview.entry} gloss={gloss} />
    case 'grammar':
      return <GrammarPreviewBody entry={preview.entry} gloss={gloss} />
    case 'course-grammar':
      return (
        <CourseGrammarPreviewBody entry={preview.entry} point={preview.point} gloss={gloss} />
      )
    case 'chapter':
      return <ChapterPreviewBody meta={preview.meta} gloss={gloss} />
    case 'section':
      return <SectionPreviewBody preview={preview} />
  }
}

function EntityPreviewHover({
  target,
  side,
  align,
  children,
}: Omit<EntityPreviewProps, 'disabled'>) {
  const [open, setOpen] = useState(false)
  const key = previewTargetKey(target)
  const targetRef = useRef(target)
  targetRef.current = target

  const [state, setState] = useState<{
    key: string
    data: ResolvedPreview | null
    missing: boolean
  } | null>(null)

  useEffect(() => {
    if (!open) return
    const current = targetRef.current
    if (current.kind === 'section') return

    const cached = getCachedPreview(current)
    if (cached) {
      setState({ key, data: cached, missing: false })
      return
    }

    let alive = true
    const initial = getInitialPreview(current)
    setState({ key, data: initial, missing: false })

    resolvePreview(current).then((data) => {
      if (!alive) return
      if (data) {
        setState({ key, data, missing: false })
      } else if (!initial) {
        setState({ key, data: null, missing: true })
      }
    })

    return () => {
      alive = false
    }
  }, [open, key])

  const activeState = state?.key === key ? state : null
  const displayData = activeState?.data ?? (open ? getInitialPreview(target) : null)
  const isMissing = activeState?.missing === true && !displayData

  return (
    <HoverCard open={open} onOpenChange={setOpen} openDelay={240} closeDelay={120}>
      <HoverCardTrigger asChild>{children}</HoverCardTrigger>
      <HoverCardContent
        side={side}
        align={align}
        data-testid="entity-preview-card"
        data-preview-kind={target.kind}
        onClick={(e) => e.stopPropagation()}
      >
        {displayData ? (
          <EntityPreviewBody preview={displayData} />
        ) : isMissing ? (
          <div className="py-1 font-mono text-xs text-muted-foreground">
            {L('Preview unavailable.', 'Không có bản xem nhanh.')}
          </div>
        ) : (
          <div className="py-1 font-mono text-xs text-muted-foreground">
            {L('Loading preview…', 'Đang tải xem nhanh…')}
          </div>
        )}
      </HoverCardContent>
    </HoverCard>
  )
}

export function EntityPreview({
  target,
  disabled,
  side,
  align,
  children,
}: EntityPreviewProps) {
  if (disabled || !supportsHoverPreview()) return children
  return (
    <EntityPreviewHover target={target} side={side} align={align}>
      {children}
    </EntityPreviewHover>
  )
}
