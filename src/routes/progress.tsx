import { meaningScore } from '@/lib/data/search'
import { useWordGloss } from '@/components/verbs/word-gloss'
import { useEffect, useMemo, useState } from 'react'
import { createFileRoute, Link, useLocation, useNavigate } from '@tanstack/react-router'
import { toHiragana } from 'wanakana'
import { EntityPreview } from '@/components/preview/EntityPreview'
import { STATUS_LABELS, StatusBadge } from '@/components/progress/StatusBadge'
import { SyncNowButton } from '@/components/sync/SyncNowButton'
import { SyncStatusInline } from '@/components/sync/SyncStatusInline'
import { Button } from '@/components/ui/button'
import { Chip, ChipGroup } from '@/components/ui/chip'
import { Furigana } from '@/components/verbs/Furigana'
import { SearchBox } from '@/components/verbs/SearchBox'
import { FORM_LABELS } from '@/lib/conjugation'
import { loadVerbLevels, loadVocabLevels } from '@/lib/data/loader'
import type { VerbEntry, VocabEntry } from '@/lib/data/types'
import { L } from '@/lib/lang'
import { accuracyOf, formBreakdown, wordStatus, type WordStatus } from '@/lib/progress/analytics'
import { useProgress } from '@/lib/progress/context'
import type { VerbStat } from '@/lib/progress/store'
import { requestAutoSync } from '@/lib/sync/bootstrap'
import { rowClickGuard } from '@/lib/row-click'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/progress')({
  component: ProgressPage,
})

// same visible-row budget as the word lists (ruby is expensive to render)
const PAGE = 100
const TREND_SESSIONS = 30

interface WordRow {
  id: string
  stat: VerbStat
  word: VerbEntry | VocabEntry
  /** which detail route the row links to */
  isVerb: boolean
  accuracy: number
  status: WordStatus
}

type SortKey = 'weakest' | 'practiced' | 'recent'

function sortRows(rows: WordRow[], sort: SortKey): WordRow[] {
  const sorted = [...rows]
  switch (sort) {
    case 'weakest':
      return sorted.sort((a, b) => a.accuracy - b.accuracy || b.stat.seen - a.stat.seen)
    case 'practiced':
      return sorted.sort((a, b) => b.stat.seen - a.stat.seen || a.accuracy - b.accuracy)
    case 'recent':
      return sorted.sort(
        (a, b) => b.stat.lastSeen.localeCompare(a.stat.lastSeen) || b.stat.seen - a.stat.seen,
      )
  }
}

function matchesQuery(word: VerbEntry | VocabEntry, q: string): boolean {
  const query = q.trim().toLowerCase()
  if (!query) return true
  const kana = toHiragana(query)
  return (
    word.kanji.includes(query) ||
    word.kana.includes(query) ||
    toHiragana(word.kana).includes(kana) ||
    word.romaji.toLowerCase().includes(query) ||
    meaningScore(word.gloss, query) > 0
  )
}

function SummaryCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-lg border p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 text-xl font-semibold">{value}</div>
      {sub && <div className="mt-0.5 text-xs text-muted-foreground">{sub}</div>}
    </div>
  )
}

function AccuracyBar({ value, className }: { value: number; className?: string }) {
  return (
    <div className={cn('h-1.5 overflow-hidden rounded-full bg-muted', className)}>
      <div
        className={cn('meter h-full', value < 0.6 ? 'bar-weak' : 'bg-primary')}
        style={{ width: `${Math.round(value * 100)}%` }}
      />
    </div>
  )
}

function ProgressPage() {
  const meaning = useWordGloss()
  const { progress } = useProgress()
  const navigate = useNavigate()

  // entering the page reconciles with Drive so the numbers shown are the
  // freshest across devices (silent, gated off when not linked/undecided)
  useEffect(() => {
    requestAutoSync()
  }, [])

  const statIds = useMemo(() => Object.keys(progress.verbs), [progress.verbs])
  const hasStats = statIds.length > 0

  // resolve stat ids → entries; quizzes only draw from the JLPT levels, so
  // loading all ten level files covers every id that can appear here
  const [maps, setMaps] = useState<{
    verb: Map<string, VerbEntry>
    vocab: Map<string, VocabEntry>
  } | null>(null)
  useEffect(() => {
    if (!hasStats) return
    let alive = true
    Promise.all([loadVerbLevels([5, 4, 3, 2, 1]), loadVocabLevels([5, 4, 3, 2, 1])]).then(
      ([verbs, vocab]) => {
        if (!alive) return
        setMaps({
          verb: new Map(verbs.map((v) => [v.id, v])),
          vocab: new Map(vocab.map((w) => [w.id, w])),
        })
      },
    )
    return () => {
      alive = false
    }
  }, [hasStats])

  const resolved = useMemo(() => {
    if (!maps) return null
    const rows: WordRow[] = []
    let unresolved = 0
    for (const [id, stat] of Object.entries(progress.verbs)) {
      // the same id can exist in both datasets — the recorded kind picks
      const preferVerb = stat.kind !== 'vocab'
      const verb = maps.verb.get(id)
      const vocab = maps.vocab.get(id)
      const word = preferVerb ? (verb ?? vocab) : (vocab ?? verb)
      if (!word) {
        unresolved += 1
        continue
      }
      rows.push({
        id,
        stat,
        word,
        isVerb: word === verb,
        accuracy: accuracyOf(stat),
        status: wordStatus(stat),
      })
    }
    return { rows, unresolved }
  }, [maps, progress.verbs])

  // ---- word-table controls --------------------------------------------------
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<SortKey>('weakest')
  // multi-select filters; empty = no constraint (site-wide convention)
  const [kinds, setKinds] = useState<('verb' | 'vocab')[]>([])
  const [statuses, setStatuses] = useState<WordStatus[]>([])
  const [visible, setVisible] = useState(PAGE)

  const toggleIn = <T,>(list: T[], item: T): T[] =>
    list.includes(item) ? list.filter((x) => x !== item) : [...list, item]

  const filtered = useMemo(() => {
    if (!resolved) return null
    let rows = resolved.rows
    if (kinds.length > 0) rows = rows.filter((r) => kinds.includes(r.isVerb ? 'verb' : 'vocab'))
    if (statuses.length > 0) rows = rows.filter((r) => statuses.includes(r.status))
    if (q) rows = rows.filter((r) => matchesQuery(r.word, q))
    return sortRows(rows, sort)
  }, [resolved, kinds, statuses, q, sort])

  // new filter/sort → back to one page
  useEffect(() => setVisible(PAGE), [q, sort, kinds, statuses])

  const forms = useMemo(() => formBreakdown(progress), [progress])
  const trend = useMemo(() => progress.sessions.slice(-TREND_SESSIONS), [progress.sessions])

  // dashboard cards deep-link to a section — scroll once the data is in
  const hash = useLocation({ select: (l) => l.hash.replace(/^#/, '') })
  const ready = filtered !== null
  useEffect(() => {
    if (hash && ready) document.getElementById(hash)?.scrollIntoView()
  }, [hash, ready])

  const totals = useMemo(() => {
    const rows = resolved?.rows ?? []
    const seen = rows.reduce((a, r) => a + r.stat.seen, 0)
    const correct = rows.reduce((a, r) => a + r.stat.correct, 0)
    return {
      words: rows.length,
      seen,
      correct,
      weak: rows.filter((r) => r.status === 'weak').length,
      solid: rows.filter((r) => r.status === 'solid').length,
    }
  }, [resolved])

  if (!hasStats) {
    return (
      <div className="mx-auto max-w-xl py-16 text-center">
        <h1 className="text-2xl font-semibold">{L('Progress', 'Tiến độ')}</h1>
        <p className="mt-3 text-muted-foreground">
          {L(
            "Nothing to show yet — finish a quiz and every word you answer will be tracked here: how often you met it, how often you got it right, and where you're weakest.",
            'Chưa có dữ liệu. Hãy làm xong một bài luyện tập để theo dõi số lần gặp, tỉ lệ đúng và các từ bạn còn yếu.',
          )}
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Button asChild>
            <Link to="/quiz">{L('Conjugation Quiz', 'Luyện chia động từ')}</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link to="/quiz/vocab">{L('Vocabulary Quiz', 'Luyện từ vựng')}</Link>
          </Button>
        </div>
        {/* linked but empty here (fresh browser): surface the Drive state —
            a pending decision or a sync in flight is why it's still empty */}
        <SyncNowButton withStatus className="mt-5 justify-center" />
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{L('Progress', 'Tiến độ')}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {L(
              "Every quizzed word, tracked in this browser. Weakest first — that's what to review next.",
              'Mọi từ đã luyện được lưu trên trình duyệt này, xếp từ yếu nhất trước để bạn ôn tiếp.',
            )}
          </p>
        </div>
        {/* phones: full-width stacked buttons, status centered under them;
            sm+: inline right-aligned row with the status underneath */}
        <div className="flex w-full flex-col gap-1.5 sm:w-auto sm:items-end">
          <div className="flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row sm:items-center">
            <SyncNowButton size="default" className="w-full sm:w-auto" />
            <Button asChild className="w-full sm:w-auto">
              <Link to="/quiz">{L('Start a Quiz', 'Bắt đầu luyện tập')}</Link>
            </Button>
          </div>
          <SyncStatusInline className="self-center sm:self-end" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
        <SummaryCard label={L('Words practiced', 'Từ đã luyện')} value={String(totals.words)} />
        <SummaryCard
          label={L('Answer accuracy', 'Độ chính xác')}
          value={totals.seen > 0 ? `${Math.round((totals.correct / totals.seen) * 100)}%` : '—'}
          sub={L(`${totals.correct}/${totals.seen} answers`, `${totals.correct}/${totals.seen} câu`)}
        />
        <SummaryCard
          label={L('Weak words', 'Từ yếu')}
          value={String(totals.weak)}
          sub={L('review these', 'cần ôn lại')}
        />
        <SummaryCard
          label={L('Solid words', 'Từ vững')}
          value={String(totals.solid)}
          sub={L('keep it up', 'phát huy nhé')}
        />
      </div>

      {trend.length > 1 && (
        <section id="sessions" className="scroll-mt-16">
          <h2 className="mb-2 text-lg font-semibold">{L('Recent Sessions', 'Các phiên gần đây')}</h2>
          <div className="flex h-20 items-end gap-1 rounded-lg border p-3">
            {trend.map((s, i) => {
              const acc = s.total > 0 ? s.correct / s.total : 0
              return (
                <div
                  key={i}
                  className={cn(
                    'max-w-4 flex-1 rounded-sm',
                    acc < 0.6 ? 'bar-weak' : 'bg-primary/70',
                  )}
                  style={{ height: `${Math.max(8, Math.round(acc * 100))}%` }}
                  title={L(
                    `${s.date} · ${s.kind ?? 'verb'} quiz · ${s.correct}/${s.total}`,
                    `${s.date} · ${s.kind === 'vocab' ? 'từ vựng' : 'chia động từ'} · ${s.correct}/${s.total}`,
                  )}
                />
              )
            })}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {L(
              `Accuracy per session, oldest to newest (last ${trend.length} sessions).`,
              `Độ chính xác từng phiên từ cũ đến mới (${trend.length} phiên gần nhất).`,
            )}
          </p>
        </section>
      )}

      {forms.length > 0 && (
        <section>
          <h2 className="mb-2 text-lg font-semibold">{L('Conjugation Forms', 'Các thể chia')}</h2>
          <p className="mb-3 text-xs text-muted-foreground">
            {L(
              'Accuracy per asked form in the conjugation quiz, weakest first.',
              'Độ chính xác theo từng thể trong bài chia động từ, yếu nhất xếp trước.',
            )}
          </p>
          <div className="grid grid-cols-1 gap-x-8 gap-y-2.5 sm:grid-cols-2">
            {forms.map((row) => (
              <div key={row.form}>
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span>
                    {FORM_LABELS[row.form].label}{' '}
                    <span lang="ja" className="text-xs text-muted-foreground">
                      {FORM_LABELS[row.form].ja}
                    </span>
                  </span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {Math.round(row.accuracy * 100)}% · {row.correct}/{row.seen}
                  </span>
                </div>
                <AccuracyBar value={row.accuracy} className="mt-1" />
              </div>
            ))}
          </div>
        </section>
      )}

      <section id="words" className="scroll-mt-16 space-y-3">
        <h2 className="text-lg font-semibold">{L('Words', 'Từ vựng')}</h2>
        <SearchBox
          value={q}
          onChange={setQ}
          placeholder={L('Search your practiced words…', 'Tìm trong các từ đã luyện…')}
        />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <ChipGroup label={L('Sort', 'Sắp xếp')}>
            <Chip active={sort === 'weakest'} onClick={() => setSort('weakest')}>
              {L('Weakest', 'Yếu nhất')}
            </Chip>
            <Chip active={sort === 'practiced'} onClick={() => setSort('practiced')}>
              {L('Most Practiced', 'Luyện nhiều nhất')}
            </Chip>
            <Chip active={sort === 'recent'} onClick={() => setSort('recent')}>
              {L('Recent', 'Gần đây')}
            </Chip>
          </ChipGroup>
          <ChipGroup
            label={L('Type', 'Loại từ')}
            onLabelClick={() =>
              setKinds(kinds.length === 2 ? [] : ['verb', 'vocab'])
            }
            labelTitle={L('select/deselect both types', 'chọn/bỏ chọn cả hai')}
          >
            <Chip
              active={kinds.includes('verb')}
              onClick={() => setKinds(toggleIn(kinds, 'verb'))}
            >
              {L('Verbs', 'Động từ')}
            </Chip>
            <Chip
              active={kinds.includes('vocab')}
              onClick={() => setKinds(toggleIn(kinds, 'vocab'))}
            >
              {L('Vocabulary', 'Từ vựng')}
            </Chip>
          </ChipGroup>
          <ChipGroup
            label={L('Status', 'Trạng thái')}
            onLabelClick={() =>
              setStatuses(
                statuses.length === 4 ? [] : ['weak', 'learning', 'solid', 'new'],
              )
            }
            labelTitle={L('select/deselect all statuses', 'chọn/bỏ chọn tất cả')}
          >
            {(['weak', 'learning', 'solid', 'new'] as const).map((s) => (
              <Chip key={s} active={statuses.includes(s)} onClick={() => setStatuses(toggleIn(statuses, s))}>
                {STATUS_LABELS[s]}
              </Chip>
            ))}
          </ChipGroup>
        </div>

        {filtered === null ? (
          <div className="py-12 text-center text-sm text-muted-foreground">
            {L('Loading…', 'Đang tải…')}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-lg border border-dashed py-12 text-center text-sm text-muted-foreground">
            {L('No practiced words match these filters.', 'Không có từ nào khớp bộ lọc.')}
          </div>
        ) : (
          <div>
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="sticky top-12 z-10 border-b bg-background text-left text-xs text-muted-foreground">
                  <th className="py-1.5 pr-2 font-medium">{L('Word', 'Từ')}</th>
                  <th className="hidden py-1.5 pr-2 font-medium sm:table-cell">{L('Meaning', 'Nghĩa')}</th>
                  <th className="py-1.5 pr-2 text-right font-medium">{L('Seen', 'Số lần')}</th>
                  <th className="py-1.5 pr-2 font-medium">{L('Accuracy', 'Độ chính xác')}</th>
                  <th className="py-1.5 pr-2 font-medium">{L('Status', 'Trạng thái')}</th>
                  <th className="hidden py-1.5 font-medium md:table-cell">{L('Last Seen', 'Lần cuối')}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.slice(0, visible).map((row) => (
                  <tr
                    key={`${row.isVerb ? 'v' : 'w'}${row.id}`}
                    className="group cursor-pointer border-b border-border/60 hover:bg-muted/50"
                    onClick={(e) => {
                      if (rowClickGuard(e)) return
                      if (row.isVerb) navigate({ to: '/verbs/$verbId', params: { verbId: row.id } })
                      else navigate({ to: '/vocab/$wordId', params: { wordId: row.id } })
                    }}
                  >
                    <td className="py-0 pr-2">
                      {row.isVerb ? (
                        <EntityPreview
                          target={{
                            kind: 'verb',
                            id: row.id,
                            prefill: row.word as VerbEntry,
                          }}
                        >
                          <Link
                            to="/verbs/$verbId"
                            params={{ verbId: row.id }}
                            className="flex items-center py-1.5 text-base leading-snug"
                          >
                            <Furigana segments={row.word.furigana} />
                          </Link>
                        </EntityPreview>
                      ) : (
                        <EntityPreview
                          target={{
                            kind: 'vocab',
                            id: row.id,
                            prefill: row.word as VocabEntry,
                          }}
                        >
                          <Link
                            to="/vocab/$wordId"
                            params={{ wordId: row.id }}
                            className="flex items-center py-1.5 text-base leading-snug"
                          >
                            <Furigana segments={row.word.furigana} />
                          </Link>
                        </EntityPreview>
                      )}
                    </td>
                    <td className="hidden max-w-0 truncate py-1.5 pr-2 text-muted-foreground sm:table-cell" style={{ width: '35%' }}>
                      {meaning(row.word)}
                    </td>
                    <td className="py-1.5 pr-2 text-right text-muted-foreground tabular-nums">
                      {row.stat.seen}×
                    </td>
                    <td className="py-1.5 pr-2">
                      <div
                        className="flex items-center gap-2"
                        title={L(
                          `${row.stat.correct} correct, ${row.stat.wrong} wrong`,
                          `${row.stat.correct} đúng, ${row.stat.wrong} sai`,
                        )}
                      >
                        <span className="w-9 text-right text-muted-foreground tabular-nums">
                          {Math.round(row.accuracy * 100)}%
                        </span>
                        <AccuracyBar value={row.accuracy} className="hidden w-16 sm:block" />
                      </div>
                    </td>
                    <td className="py-1.5 pr-2">
                      <StatusBadge status={row.status} />
                    </td>
                    <td className="hidden py-1.5 text-muted-foreground tabular-nums md:table-cell">
                      {row.stat.lastSeen}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex items-center justify-between py-3 text-xs text-muted-foreground">
              <span>
                {L(
                  `${Math.min(visible, filtered.length)} of ${filtered.length} words`,
                  `${Math.min(visible, filtered.length)}/${filtered.length} từ`,
                )}
              </span>
              {filtered.length > visible && (
                <Button variant="outline" size="sm" onClick={() => setVisible((v) => v + PAGE)}>
                  {L('Show More', 'Xem thêm')}
                </Button>
              )}
            </div>
            {resolved && resolved.unresolved > 0 && (
              <p className="text-xs text-muted-foreground">
                {L(
                  `${resolved.unresolved} practiced word${resolved.unresolved === 1 ? ' is' : 's are'} no longer in the current dataset and can't be shown.`,
                  `${resolved.unresolved} từ đã luyện không còn trong bộ dữ liệu hiện tại nên không thể hiển thị.`,
                )}
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  )
}
