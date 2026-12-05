import { Link } from '@tanstack/react-router'
import { BookOpen, ChevronDown, TriangleAlert } from 'lucide-react'
import { GrammarText } from '@/components/course/GrammarRef'
import { RubyHtml } from '@/components/course/RubyHtml'
import { EntityPreview } from '@/components/preview/EntityPreview'
import { ParseSentenceLink } from '@/components/verbs/ExampleSentences'
import { L } from '@/lib/lang'
import { useGloss, useT } from '@/lib/tori/gloss'
import { formatGrammarPattern, useGrammarIndex } from '@/lib/tori/grammar-index'
import type { ChapterShard, GrammarIndex } from '@/lib/tori/types'
import { cn } from '@/lib/utils'

function GrammarDetail({
  g,
  grammarIndex,
}: {
  g: ChapterShard['grammar'][number]
  grammarIndex: GrammarIndex | null
}) {
  const t = useT()
  const gloss = useGloss()
  const rich = g.richExamples ?? []
  return (
    <div className="space-y-4 border-t px-3 pt-3 pb-4">
      <p className="text-[0.95rem] leading-relaxed">
        <GrammarText text={t(g.explanation)} index={grammarIndex} />
      </p>

      {g.slug && (
        <div>
          <EntityPreview target={{ kind: 'grammar', slug: g.slug }}>
            <Link
              to="/grammar/$slug"
              params={{ slug: g.slug }}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-primary underline-offset-2 hover:underline"
            >
              <BookOpen className="size-3.5" />
              {L('Full Reference', 'Tra cứu đầy đủ')}
            </Link>
          </EntityPreview>
        </div>
      )}

      {g.formationRules && g.formationRules.length > 0 && (
        <section>
          <h3 className="mb-1.5 text-sm font-semibold">{L('How to Build It', 'Cấu tạo')}</h3>
          <ul className="space-y-1 text-sm">
            {g.formationRules.map((r, i) => (
              <li key={i} className="flex flex-wrap gap-x-3 rounded-md border px-2.5 py-1.5">
                <span>{(gloss === 'vi' ? r.formVi : r.formEn) ?? r.form}</span>
                <span lang="ja" className="text-muted-foreground">{r.exampleStr}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {g.pragmatics && (g.pragmatics.intent || g.pragmatics.tones.length > 0) && (
        <section className="text-sm">
          <h3 className="mb-1.5 font-semibold">{L('Usage', 'Cách dùng')}</h3>
          {g.pragmatics.tones.length > 0 && (
            <div className="mb-1 flex flex-wrap gap-1">
              {g.pragmatics.tones.map((tone) => (
                <span key={tone} className="rounded border px-1.5 py-0.5 text-xs text-muted-foreground capitalize">
                  {tone}
                </span>
              ))}
            </div>
          )}
          {[g.pragmatics.intent, g.pragmatics.emotionalNuance, g.pragmatics.speakerStance]
            .filter(Boolean)
            .map((x, i) => (
              <p key={i} className="text-muted-foreground">
                <GrammarText text={t(x)} index={grammarIndex} />
              </p>
            ))}
        </section>
      )}

      {g.notesAndPitfalls && g.notesAndPitfalls.length > 0 && (
        <section>
          <h3 className="mb-1.5 text-sm font-semibold">{L('Watch Out', 'Lưu ý')}</h3>
          <ul className="space-y-2">
            {g.notesAndPitfalls.map((p, i) => (
              <li key={i} className="flex gap-2.5 rounded-md border p-3 text-sm leading-relaxed">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                <div className="space-y-1">
                  <div className="font-medium">
                    <GrammarText text={t(p.title)} index={grammarIndex} />
                  </div>
                  <div>
                    <GrammarText text={t(p.description)} index={grammarIndex} />
                  </div>
                  {p.examples?.map((ex, j) => (
                    <div key={j} className="text-xs">
                      <span lang="ja" className="text-muted-foreground line-through">{ex.incorrect}</span>
                      <span className="mx-1.5">→</span>
                      <span lang="ja">{ex.correct}</span>
                      {ex.explanation && (
                        <div className="text-muted-foreground">
                          <GrammarText text={t(ex.explanation)} index={grammarIndex} />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h3 className="mb-1.5 text-sm font-semibold">{L('Examples', 'Ví dụ')}</h3>
        <ul className="space-y-2.5">
          {rich.length > 0
            ? rich.map((ex, i) => (
                <li key={i}>
                  <RubyHtml html={ex.jaRuby} fallback={ex.ja} className="text-base" />
                  <ParseSentenceLink ja={ex.ja} />
                  <div className="text-sm text-muted-foreground">{t(ex)}</div>
                  {ex.contextualExplanation && (
                    <div className="text-xs text-muted-foreground/80">
                      <GrammarText text={t(ex.contextualExplanation)} index={grammarIndex} />
                    </div>
                  )}
                </li>
              ))
            : g.examples.map((ex, i) => (
                <li key={i}>
                  <RubyHtml html={ex.jaRuby} fallback={ex.ja} className="text-base" />
                  <ParseSentenceLink ja={ex.ja} />
                  <div className="text-sm text-muted-foreground">{t(ex)}</div>
                </li>
              ))}
        </ul>
      </section>
    </div>
  )
}

export function GrammarTab({
  shard,
  item,
  onItem,
}: {
  shard: ChapterShard
  item?: string
  onItem: (item: string | undefined) => void
}) {
  const t = useT()
  const gloss = useGloss()
  const grammarIndex = useGrammarIndex()
  if (shard.grammar.length === 0) {
    return (
      <div className="rounded-lg border border-dashed py-12 text-center text-sm text-muted-foreground">
        {L('No grammar points in this chapter.', 'Bài này chưa có ngữ pháp.')}
      </div>
    )
  }
  return (
    <ul className="space-y-2">
      {shard.grammar.map((g) => {
        const open = item === g.id
        return (
          <li key={g.id} id={g.id} className="rounded-lg border">
            <button
              type="button"
              aria-expanded={open}
              onClick={() => onItem(open ? undefined : g.id)}
              className="flex w-full items-start gap-3 px-3 py-2.5 text-left hover:bg-muted/40"
            >
              <span className="w-8 shrink-0 pt-1 text-xs text-muted-foreground tabular-nums">{g.num}</span>
              <span className="min-w-0 flex-1">
                <RubyHtml
                  html={g.patternRuby ? formatGrammarPattern(g.patternRuby, gloss) : undefined}
                  fallback={formatGrammarPattern(g.pattern, gloss)}
                  className="text-lg leading-relaxed"
                />
                <span className="block text-sm text-muted-foreground">{t(g.meaning)}</span>
              </span>
              <ChevronDown
                className={cn('mt-1.5 size-4 shrink-0 text-muted-foreground transition-transform duration-100', open && 'rotate-180')}
              />
            </button>
            {open && <GrammarDetail g={g} grammarIndex={grammarIndex} />}
          </li>
        )
      })}
    </ul>
  )
}
