import { useWordGloss } from '@/components/verbs/word-gloss'
import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowLeft, ExternalLink } from 'lucide-react'
import { EntityPreview } from '@/components/preview/EntityPreview'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Furigana } from '@/components/verbs/Furigana'
import { LevelBadge } from '@/components/verbs/VerbBadges'
import { PosBadge } from '@/components/vocab/PosBadge'
import { VerbChainParts } from '@/components/parser/VerbChainParts'
import { findKanjiChars } from '@/lib/data/loader'
import type { ParsedWord } from '@/lib/data/parse-sentence'
import type { KanjiEntry, VocabEntry } from '@/lib/data/types'
import { L } from '@/lib/lang'
import { useGloss } from '@/lib/tori/gloss'

/**
 * Clicking a parsed word opens this summary instead of navigating away —
 * the breakdown stays put. The full detail page opens in a new tab.
 */
export function WordSummaryDialog({
  word,
  onClose,
}: {
  word: ParsedWord | null
  onClose: () => void
}) {
  const meaning = useWordGloss()
  const gloss = useGloss()
  // a merged compound's Parts swap the dialog to a component word; internal
  // state (not a callback) so the three parents (parser + both quiz
  // feedbacks) stay untouched — reset whenever a new word opens
  const [shown, setShown] = useState<ParsedWord | null>(null)
  useEffect(() => setShown(null), [word])
  const active = shown ?? word
  const entry = active?.entry ?? null
  const [kanji, setKanji] = useState<KanjiEntry[] | null>(null)
  useEffect(() => {
    if (!entry) return
    if (entry.kanjiChars.length === 0) {
      setKanji([])
      return
    }
    let alive = true
    setKanji(null)
    findKanjiChars(entry.kanjiChars).then((map) => {
      if (alive) {
        setKanji(entry.kanjiChars.map((c) => map[c]).filter((k): k is KanjiEntry => Boolean(k)))
      }
    })
    return () => {
      alive = false
    }
  }, [entry])

  const formLabel =
    active?.formLabel === 'Conjugated'
      ? L('Conjugated form', 'Dạng đã chia')
      : (active?.formLabel ?? null)

  return (
    <Dialog
      open={word !== null}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent className="max-w-md">
        {active && entry && (
          <>
            <DialogHeader>
              {shown && word && (
                <button
                  type="button"
                  onClick={() => setShown(null)}
                  className="flex items-center gap-1 self-start text-xs text-muted-foreground transition-colors duration-100 hover:text-foreground"
                >
                  <ArrowLeft className="size-3.5" />{' '}
                  {L(
                    <>
                      Back to <span lang="ja">{word.entry.kanji}</span>
                    </>,
                    <>
                      Quay lại <span lang="ja">{word.entry.kanji}</span>
                    </>,
                  )}
                </button>
              )}
              <DialogTitle className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-left">
                <Furigana segments={entry.furigana} className="text-3xl leading-tight" />
                {entry.kana !== entry.kanji && (
                  <span lang="ja" className="text-base font-normal text-muted-foreground">
                    {entry.kana}
                  </span>
                )}
                {entry.romaji && (
                  <span className="text-xs font-normal text-muted-foreground">
                    {entry.romaji}
                  </span>
                )}
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-3 text-sm">
              <div className="flex flex-wrap items-center gap-1.5">
                {active.counterUse && (
                  <Badge variant="outline" className="px-1.5 font-normal text-primary">
                    {L('Counter here', 'Dùng làm lượng từ')}
                  </Badge>
                )}
                {formLabel && (
                  <Badge variant="outline" className="px-1.5 font-normal text-primary">
                    {formLabel}
                  </Badge>
                )}
                {active.isVerb ? (
                  <Badge variant="outline" className="px-1.5 font-normal text-muted-foreground">
                    {L('Verb', 'Động từ')}
                  </Badge>
                ) : (
                  <PosBadge pos={(entry as VocabEntry).pos} />
                )}
                <LevelBadge level={entry.jlpt} />
              </div>

              {formLabel && (
                <p className="text-muted-foreground">
                  {/* "Here", not "in this sentence" — the popup also serves
                      quiz-feedback option rows */}
                  {L(
                    <>
                      Here it appears as{' '}
                      <span lang="ja" className="text-foreground">
                        {active.surface}
                      </span>{' '}
                      — the {formLabel.toLowerCase()} of the dictionary form{' '}
                      <span lang="ja" className="text-foreground">
                        {entry.kanji}
                      </span>
                      .
                    </>,
                    <>
                      Ở đây từ xuất hiện dưới dạng{' '}
                      <span lang="ja" className="text-foreground">
                        {active.surface}
                      </span>
                      , tức {formLabel.toLowerCase()} của dạng từ điển{' '}
                      <span lang="ja" className="text-foreground">
                        {entry.kanji}
                      </span>
                      .
                    </>,
                  )}
                </p>
              )}

              {/* honest note when the token acts as a counter but no counter
                  entry exists in the data (146本 — 本's counter sense lives
                  inside the same JMdict entry as "book") */}
              {active.counterUse && (
                <p className="text-muted-foreground">
                  {L(
                    <>
                      Here{' '}
                      <span lang="ja" className="text-foreground">
                        {active.surface}
                      </span>{' '}
                      comes right after a number, so it works as a{' '}
                      <span className="text-foreground">counter</span> — the meanings
                      below describe the standalone word.
                    </>,
                    <>
                      Ở đây{' '}
                      <span lang="ja" className="text-foreground">
                        {active.surface}
                      </span>{' '}
                      đứng ngay sau số nên đóng vai trò{' '}
                      <span className="text-foreground">lượng từ</span>, còn các nghĩa bên
                      dưới là của từ đứng độc lập.
                    </>,
                  )}
                </p>
              )}

              <div>
                <h3 className="mb-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  {L('Meaning', 'Nghĩa')}
                </h3>
                <ul className="list-disc space-y-0.5 pl-4">
                  <li>{meaning(entry)}</li>
                </ul>
              </div>

              {/* homograph escape hatch: the parser's tie-break has no
                  sentence context, so when other entries claim the same
                  written form (うち → 内) the reader can compare them */}
              {active.alternatives && active.alternatives.length > 0 && (
                <div>
                  <h3 className="mb-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                    {L('Could Also Be', 'Có thể là')}
                  </h3>
                  <p className="mb-1.5 text-xs text-muted-foreground">
                    {L(
                      "Written the same way — if the meaning above doesn't fit the sentence, one of these may be the real match.",
                      'Viết giống nhau, nếu nghĩa trên không hợp câu thì có thể là một trong các từ này.',
                    )}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {active.alternatives.map((alt) => (
                      <button
                        key={`${alt.isVerb ? 'v' : 'w'}:${alt.entry.id}`}
                        type="button"
                        onClick={() => setShown(alt)}
                        className="fx flex items-baseline gap-2 rounded-md border px-2 py-1.5 text-left"
                      >
                        <span lang="ja" className="text-base leading-none">
                          {alt.entry.kanji}
                        </span>
                        {alt.entry.kana !== alt.entry.kanji && (
                          <span lang="ja" className="text-xs text-muted-foreground">
                            {alt.entry.kana}
                          </span>
                        )}
                        <span className="max-w-36 truncate text-xs text-muted-foreground">
                          {meaning(alt.entry, true)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* components of a pattern-merged compound (参加 + 者) — each
                  linked part swaps this dialog to its own entry */}
              {active.parts && active.parts.some((p) => p.base || p.label) ? (
                <VerbChainParts parts={active.parts} />
              ) : active.parts && active.parts.length > 0 && (
                <div>
                  <h3 className="mb-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                    {L('Parts', 'Thành phần')}
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {active.parts.map((part, i) =>
                      part.word ? (
                        <button
                          key={`${i}:${part.surface}`}
                          type="button"
                          onClick={() => setShown(part.word!)}
                          className="fx flex items-baseline gap-2 rounded-md border px-2 py-1.5 text-left"
                        >
                          <span lang="ja" className="text-base leading-none">
                            {part.surface}
                          </span>
                          {part.reading && part.reading !== part.surface && (
                            <span lang="ja" className="text-xs text-muted-foreground">
                              {part.reading}
                            </span>
                          )}
                          <span className="max-w-36 truncate text-xs text-muted-foreground">
                            {meaning(part.word.entry, true)}
                          </span>
                        </button>
                      ) : (
                        <span
                          key={`${i}:${part.surface}`}
                          className="flex items-baseline gap-2 rounded-md border border-dashed px-2 py-1.5"
                        >
                          <span lang="ja" className="text-base leading-none">
                            {part.surface}
                          </span>
                          {part.reading && part.reading !== part.surface && (
                            <span lang="ja" className="text-xs text-muted-foreground">
                              {part.reading}
                            </span>
                          )}
                          <span className="text-xs text-muted-foreground">
                            {L('not in the dictionary', 'không có trong từ điển')}
                          </span>
                        </span>
                      ),
                    )}
                  </div>
                </div>
              )}

              {kanji && kanji.length > 0 && (
                <div>
                  <h3 className="mb-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                    {L('Kanji Used', 'Kanji trong từ')}
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {kanji.map((k) => (
                      <EntityPreview key={k.char} target={{ kind: 'kanji', char: k.char, prefill: k }}>
                        <Link
                          to="/kanji/$char"
                          params={{ char: k.char }}
                          target="_blank"
                          rel="noreferrer"
                          className="fx flex items-center gap-2 rounded-md border px-2 py-1.5"
                        >
                          <span lang="ja" className="text-xl leading-none">
                            {k.char}
                          </span>
                          <span className="flex min-w-0 max-w-40 flex-col leading-tight">
                            {gloss === 'vi' && k.hv && (
                              <span
                                lang="vi"
                                className="truncate font-mono text-[11px] font-semibold tracking-wide text-foreground uppercase"
                              >
                                {k.hv}
                              </span>
                            )}
                            <span className="truncate text-xs text-muted-foreground">
                              {k.meanings.slice(0, 2).join(', ')}
                            </span>
                          </span>
                        </Link>
                      </EntityPreview>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={onClose}>
                {L('Close', 'Đóng')}
              </Button>
              <EntityPreview target={{ kind: active.isVerb ? 'verb' : 'vocab', id: entry.id }}>
                <Button asChild>
                  {active.isVerb ? (
                    <Link
                      to="/verbs/$verbId"
                      params={{ verbId: entry.id }}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {L('Open Detail Page', 'Mở trang chi tiết')} <ExternalLink className="size-3.5" />
                    </Link>
                  ) : (
                    <Link
                      to="/vocab/$wordId"
                      params={{ wordId: entry.id }}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {L('Open Detail Page', 'Mở trang chi tiết')} <ExternalLink className="size-3.5" />
                    </Link>
                  )}
                </Button>
              </EntityPreview>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
