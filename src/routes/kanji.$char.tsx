import { useEffect, useMemo, useRef, useState } from 'react'
import { createFileRoute, Link, notFound, useNavigate } from '@tanstack/react-router'
import { EntityPreview } from '@/components/preview/EntityPreview'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { BackButton } from '@/components/layout/BackButton'
import { HanVietTag, KanjiMeaning } from '@/components/kanji/KanjiMeaning'
import { StrokeOrder } from '@/components/kanji/StrokeOrder'
import { Furigana } from '@/components/verbs/Furigana'
import { LevelBadge } from '@/components/verbs/VerbBadges'
import { findWordRowsByKanji } from '@/lib/data/ext-search'
import {
  findKanjiChars,
  findKanjiWords,
  loadVerbExtIndex,
  loadVocabExtIndex,
} from '@/lib/data/loader'
import type { KanjiEntry, KanjiWordRow, WordLevel } from '@/lib/data/types'
import { L } from '@/lib/lang'
import { rowClickGuard } from '@/lib/row-click'
import { useGloss } from '@/lib/tori/gloss'

export const Route = createFileRoute('/kanji/$char')({
  loader: async ({ params }) => {
    const found = await findKanjiChars([params.char])
    const entry = found[params.char]
    if (!entry) throw notFound()
    // components resolved here so the section renders without a second load
    const compChars = (entry.components ?? []).filter((c) => c !== entry.char)
    const compMap = compChars.length > 0 ? await findKanjiChars(compChars) : {}
    const components = compChars.map((c) => ({
      char: c,
      entry: compMap[c] as KanjiEntry | undefined,
    }))
    return { entry, components }
  },
  component: KanjiDetailPage,
  notFoundComponent: () => (
    <div className="py-16 text-center">
      <p className="text-muted-foreground">
        {L("This kanji isn't in the dataset.", 'Kanji này không có trong dữ liệu.')}
      </p>
      <Link
        to="/kanji"
        className="mt-3 inline-block text-primary underline-offset-2 hover:underline"
      >
        {L('Back to the kanji list', 'Về danh sách Kanji')}
      </Link>
    </div>
  ),
})

function gradeLabel(grade: number | null): string | null {
  if (grade === null) return null
  if (grade <= 6) return L(`taught in grade ${grade} (kyōiku)`, `học ở lớp ${grade} (kyōiku)`)
  if (grade === 8) return L('taught in secondary school (jōyō)', 'học ở bậc trung học (jōyō)')
  return L('name-use kanji (jinmeiyō)', 'Kanji dùng cho tên riêng (jinmeiyō)')
}

const WORDS_PAGE = 50

/**
 * Opt-in expansion to the Beyond tier. First use downloads the extended
 * search indexes (~6 MB) — the same files every other full-dictionary
 * feature shares, so they're often already cached.
 */
function LoadAllWordsButton({ loading, onClick }: { loading: boolean; onClick: () => void }) {
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={onClick}
      disabled={loading}
      title={L(
        'include every dictionary word beyond the JLPT lists (downloads the ~6 MB full-dictionary index once; shared with the other Beyond features)',
        'gồm mọi từ trong từ điển ngoài danh sách JLPT (tải một lần chỉ mục ~6 MB; dùng chung với các tính năng Mở rộng khác)',
      )}
    >
      {loading ? L('Loading Full Dictionary…', 'Đang tải từ điển…') : L('Load All Words', 'Tải tất cả từ')}
    </Button>
  )
}

function KanjiDetailPage() {
  const { entry, components } = Route.useLoaderData()
  const navigate = useNavigate()
  const gloss = useGloss()

  // precomputed at pack time (one small codepoint shard, pre-sorted) — the
  // page used to fetch all ten JLPT level files just to filter them here
  const [words, setWords] = useState<KanjiWordRow[] | null>(null)
  useEffect(() => {
    let alive = true
    findKanjiWords(entry.char).then((rows) => {
      if (alive) setWords(rows)
    })
    return () => {
      alive = false
    }
  }, [entry.char])

  // opt-in Beyond tier: scans the extended indexes (shared with the other
  // full-dictionary features and cached after the first use)
  const [extWords, setExtWords] = useState<KanjiWordRow[] | null>(null)
  const [extLoading, setExtLoading] = useState(false)
  const charRef = useRef(entry.char)

  const [visible, setVisible] = useState(WORDS_PAGE)
  useEffect(() => {
    charRef.current = entry.char
    setVisible(WORDS_PAGE)
    setExtWords(null)
    setExtLoading(false)
  }, [entry.char])

  const loadAllWords = () => {
    const char = entry.char
    setExtLoading(true)
    Promise.all([loadVerbExtIndex(), loadVocabExtIndex()])
      .then(([verbRows, vocabRows]) => {
        if (charRef.current !== char) return // navigated away mid-load
        setExtWords(findWordRowsByKanji(verbRows, vocabRows, char))
      })
      .catch(() => {
        if (charRef.current === char) setExtWords([])
      })
      .finally(() => {
        if (charRef.current === char) setExtLoading(false)
      })
  }

  const allWords = useMemo(
    () => (words === null ? null : extWords === null ? words : [...words, ...extWords]),
    [words, extWords],
  )

  const grade = gradeLabel(entry.grade)
  const linkedComponents = useMemo(
    () => components.filter((c) => c.entry),
    [components],
  )

  return (
    <div className="space-y-8">
      <header>
        <div className="mb-2">
          <BackButton fallback="/kanji" label={L('Kanji', 'Kanji')} />
        </div>
        <div className="flex flex-wrap items-start gap-x-6 gap-y-3">
          <span lang="ja" className="text-8xl leading-none">
            {entry.char}
          </span>
          <div className="min-w-0">
            <p className="text-xl">
              <KanjiMeaning entry={entry} detail />
            </p>
            {entry.ch && (
              <EntityPreview target={{ kind: 'chapter', chapter: entry.ch }}>
                <Link
                  to="/course/$chapter"
                  params={{ chapter: String(entry.ch) }}
                  search={{ tab: 'kanji' }}
                  className="mt-1 inline-block text-sm text-muted-foreground underline-offset-2 hover:underline"
                >
                  {L(`Course · Chapter ${entry.ch}`, `Giáo trình · Bài ${entry.ch}`)}
                </Link>
              </EntityPreview>
            )}
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              <LevelBadge level={(entry.jlpt ?? 0) as WordLevel} />
              <Badge variant="outline" className="px-1.5 font-normal text-muted-foreground">
                {L(`${entry.strokes} strokes`, `${entry.strokes} nét`)}
              </Badge>
              {entry.freq !== null && (
                <Badge variant="outline" className="px-1.5 font-normal text-muted-foreground">
                  {L(`freq #${entry.freq}`, `tần suất #${entry.freq}`)}
                </Badge>
              )}
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              {entry.freq !== null
                ? L(
                    `Common — the #${entry.freq} most frequent of the 2,501 newspaper-ranked kanji`,
                    `Thông dụng, đứng thứ #${entry.freq} trong 2.501 Kanji phổ biến trên báo chí`,
                  )
                : L('Not among the 2,501 frequency-ranked kanji', 'Không thuộc 2.501 Kanji xếp hạng tần suất')}
              {grade ? ` · ${grade}` : ''}
              {entry.jlpt === null ? L(' · beyond the JLPT kanji lists', ' · ngoài danh sách Kanji JLPT') : ''}
            </p>
          </div>
        </div>
      </header>

      <section>
        <h2 className="mb-2 text-lg font-semibold">{L('Readings', 'Cách đọc')}</h2>
        <dl className="space-y-2 text-base">
          {gloss === 'vi' && (
            <div className="flex flex-wrap items-baseline gap-x-3">
              <dt className="w-24 shrink-0 text-sm text-muted-foreground">Hán Việt</dt>
              <dd lang="vi" className="font-medium uppercase">
                {entry.hv ?? '—'}
              </dd>
            </div>
          )}
          <div className="flex flex-wrap items-baseline gap-x-3">
            <dt className="w-24 shrink-0 text-sm text-muted-foreground">
              {L("On'yomi", 'Âm On')} <span lang="ja">音</span>
            </dt>
            <dd lang="ja">{entry.on.length > 0 ? entry.on.join('、') : '—'}</dd>
          </div>
          <div className="flex flex-wrap items-baseline gap-x-3">
            <dt className="w-24 shrink-0 text-sm text-muted-foreground">
              {L("Kun'yomi", 'Âm Kun')} <span lang="ja">訓</span>
            </dt>
            <dd lang="ja">{entry.kun.length > 0 ? entry.kun.join('、') : '—'}</dd>
          </div>
        </dl>
        {entry.kun.some((r) => r.includes('.')) && (
          <p className="mt-2 text-xs text-muted-foreground">
            {L(
              'Dots split a kun reading from its okurigana: た.べる → 食べる.',
              'Dấu chấm tách âm kun khỏi okurigana: た.べる → 食べる.',
            )}
          </p>
        )}
      </section>

      <StrokeOrder char={entry.char} heading={L('Stroke Order', 'Thứ tự nét')} frameClass="size-14" />

      {components.length > 0 && (
        <section>
          <h2 className="mb-2 text-lg font-semibold">{L('Components', 'Bộ phận cấu thành')}</h2>
          <p className="mb-3 text-xs text-muted-foreground">
            {L(
              'The visual parts this character is built from (KRADFILE decomposition).',
              'Các bộ tạo nên chữ này (phân tách theo KRADFILE).',
            )}
          </p>
          <div className="flex flex-wrap gap-2">
            {components.map(({ char, entry: comp }) =>
              comp ? (
                <EntityPreview key={char} target={{ kind: 'kanji', char, prefill: comp }}>
                  <Link
                    to="/kanji/$char"
                    params={{ char }}
                    className="fx flex items-center gap-2.5 rounded-md border p-2.5"
                  >
                    <span lang="ja" className="text-3xl leading-none">
                      {char}
                    </span>
                    <span className="max-w-44 text-sm text-muted-foreground">
                      {gloss === 'vi' && comp.hv && <HanVietTag hv={comp.hv} className="mr-1.5" />}
                      {comp.meanings.slice(0, 2).join(', ')}
                    </span>
                  </Link>
                </EntityPreview>
              ) : (
                <span
                  key={char}
                  className="flex items-center rounded-md border p-2.5"
                  title={L('no dictionary entry for this component', 'không có mục từ điển cho bộ này')}
                >
                  <span lang="ja" className="text-3xl leading-none">
                    {char}
                  </span>
                </span>
              ),
            )}
          </div>
          {linkedComponents.length < components.length && (
            <p className="mt-2 text-xs text-muted-foreground">
              {L(
                'Components without a card link have no KANJIDIC2 entry of their own.',
                'Bộ không có liên kết là bộ không có mục riêng trong KANJIDIC2.',
              )}
            </p>
          )}
        </section>
      )}

      <section>
        <h2 className="mb-2 text-lg font-semibold">{L(`Words Using ${entry.char}`, `Từ dùng ${entry.char}`)}</h2>
        {allWords === null ? (
          <div className="py-4 text-sm text-muted-foreground">{L('Loading words…', 'Đang tải từ…')}</div>
        ) : allWords.length === 0 ? (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              {extWords === null
                ? L('No JLPT-listed verbs or vocabulary use this kanji.', 'Không có từ JLPT nào dùng Kanji này.')
                : L('No dictionary words use this kanji.', 'Không có từ nào trong từ điển dùng Kanji này.')}
            </p>
            {extWords === null && <LoadAllWordsButton loading={extLoading} onClick={loadAllWords} />}
          </div>
        ) : (
          <div>
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="py-1.5 pr-2 font-medium">{L('Word', 'Từ')}</th>
                  <th className="hidden py-1.5 pr-2 font-medium sm:table-cell">{L('Reading', 'Cách đọc')}</th>
                  <th className="py-1.5 pr-2 font-medium">{L('Meaning', 'Nghĩa')}</th>
                  <th className="py-1.5 pr-2 font-medium">{L('Type', 'Loại')}</th>
                  <th className="py-1.5 font-medium">{L('Level', 'Cấp độ')}</th>
                </tr>
              </thead>
              <tbody>
                {allWords.slice(0, visible).map(([id, isVerb, jlpt, kana, gloss, furigana]) => (
                  <tr
                    key={`${isVerb ? 'v' : 'w'}${id}`}
                    className="group cursor-pointer border-b border-border/60 hover:bg-muted/50"
                    onClick={(e) => {
                      if (rowClickGuard(e)) return
                      if (isVerb) navigate({ to: '/verbs/$verbId', params: { verbId: id } })
                      else navigate({ to: '/vocab/$wordId', params: { wordId: id } })
                    }}
                  >
                    <td className="py-0 pr-2">
                      {isVerb ? (
                        <EntityPreview target={{ kind: 'verb', id }}>
                          <Link
                            to="/verbs/$verbId"
                            params={{ verbId: id }}
                            className="flex items-center py-1.5 text-base leading-snug"
                          >
                            <Furigana segments={furigana} />
                          </Link>
                        </EntityPreview>
                      ) : (
                        <EntityPreview target={{ kind: 'vocab', id }}>
                          <Link
                            to="/vocab/$wordId"
                            params={{ wordId: id }}
                            className="flex items-center py-1.5 text-base leading-snug"
                          >
                            <Furigana segments={furigana} />
                          </Link>
                        </EntityPreview>
                      )}
                    </td>
                    <td lang="ja" className="hidden py-1.5 pr-2 text-muted-foreground sm:table-cell">
                      {kana}
                    </td>
                    <td className="max-w-0 truncate py-1.5 pr-2 text-muted-foreground" style={{ width: '40%' }}>
                      {gloss}
                    </td>
                    <td className="py-1.5 pr-2">
                      <Badge variant="outline" className="px-1.5 font-normal text-muted-foreground">
                        {isVerb ? L('Verb', 'Động từ') : L('Vocab', 'Từ vựng')}
                      </Badge>
                    </td>
                    <td className="py-1.5">
                      <LevelBadge level={jlpt} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs text-muted-foreground">
              <span>
                {L(
                  `${Math.min(visible, allWords.length)} of ${allWords.length} word${allWords.length === 1 ? '' : 's'}`,
                  `${Math.min(visible, allWords.length)} / ${allWords.length} từ`,
                )}
                {extWords !== null && extWords.length > 0 && (
                  <>
                    {L(
                      ` · ${extWords.length.toLocaleString()} beyond JLPT`,
                      ` · ${extWords.length.toLocaleString()} ngoài JLPT`,
                    )}
                  </>
                )}
              </span>
              <span className="flex items-center gap-2">
                {extWords === null && (
                  <LoadAllWordsButton loading={extLoading} onClick={loadAllWords} />
                )}
                {allWords.length > visible && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setVisible((v) => v + WORDS_PAGE)}
                  >
                    {L('Show More', 'Xem thêm')}
                  </Button>
                )}
              </span>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
