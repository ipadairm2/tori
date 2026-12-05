import { useWordGloss } from '@/components/verbs/word-gloss'
import { useEffect, useMemo, useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { EntityPreview } from '@/components/preview/EntityPreview'
import { Button } from '@/components/ui/button'
import { Chip, ChipGroup } from '@/components/ui/chip'
import { Furigana } from '@/components/verbs/Furigana'
import { LevelBadge } from '@/components/verbs/VerbBadges'
import { loadVocabLevels } from '@/lib/data/loader'
import type { JlptLevel, VocabEntry } from '@/lib/data/types'
import { L } from '@/lib/lang'

interface AntonymsSearch {
  /** e.g. "5,4" — omitted means all levels, so no pair is hidden by level */
  levels?: string
}

const UNPAIRED_PAGE = 100

const isAdjective = (w: VocabEntry) => w.pos === 'adj-i' || w.pos === 'adj-na'

export const Route = createFileRoute('/vocab/antonyms')({
  validateSearch: (search: Record<string, unknown>): AntonymsSearch => {
    const out: AntonymsSearch = {}
    // ?levels=5 arrives as a number (router JSON-parses params) — normalize.
    // 'none' = all levels deselected via the Level label toggle.
    const levels = String(search.levels ?? '')
    if (levels === 'none' || /^[1-5](,[1-5])*$/.test(levels)) out.levels = levels
    return out
  },
  component: AntonymsPage,
})

function parseLevels(levels: string | undefined): JlptLevel[] {
  if (levels === 'none') return []
  if (!levels) return [5, 4, 3, 2, 1]
  return [...new Set(levels.split(',').map(Number))].sort((a, b) => b - a) as JlptLevel[]
}

function AntonymCell({ word }: { word: VocabEntry | null }) {
  const meaning = useWordGloss()
  if (!word) {
    return <div className="p-3 text-center text-muted-foreground/50">—</div>
  }
  return (
    <EntityPreview target={{ kind: 'vocab', id: word.id, prefill: word }}>
      <Link
        to="/vocab/$wordId"
        params={{ wordId: word.id }}
        className="fx flex items-baseline gap-2.5 p-3"
      >
        <Furigana segments={word.furigana} className="text-lg" />
        <span className="min-w-0 truncate text-xs text-muted-foreground">
          {meaning(word, true)}
        </span>
        <LevelBadge level={word.jlpt} className="ml-auto shrink-0" />
      </Link>
    </EntityPreview>
  )
}

function AntonymsPage() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const levels = useMemo(() => parseLevels(search.levels), [search.levels])
  const [unpairedShown, setUnpairedShown] = useState(UNPAIRED_PAGE)

  // all levels load so a partner from a harder level still shows up
  const [all, setAll] = useState<VocabEntry[] | null>(null)
  useEffect(() => {
    let alive = true
    loadVocabLevels([5, 4, 3, 2, 1]).then((list) => {
      if (alive) setAll(list)
    })
    return () => {
      alive = false
    }
  }, [])

  const pairs = useMemo(() => {
    if (!all) return null
    const byId = new Map(all.map((w) => [w.id, w]))
    // strictly adjectives — both columns (this page only loads JLPT tiers)
    const rows = all.filter(
      (w) => isAdjective(w) && levels.includes(w.jlpt as JlptLevel),
    )
    const used = new Set<string>()
    const paired: [VocabEntry, VocabEntry][] = []
    const alone: VocabEntry[] = []
    for (const word of rows) {
      if (used.has(word.id)) continue
      used.add(word.id)
      const partner = (word.antonyms ?? [])
        .map((id) => byId.get(id))
        .find((w): w is VocabEntry => Boolean(w && isAdjective(w)))
      if (partner) {
        used.add(partner.id)
        paired.push([word, partner])
      } else {
        alone.push(word)
      }
    }
    return { paired, alone }
  }, [all, levels])

  const setSearch = (patch: Partial<AntonymsSearch>) => {
    setUnpairedShown(UNPAIRED_PAGE)
    navigate({ search: { ...search, ...patch }, replace: true })
  }

  const setLevels = (next: JlptLevel[]) => {
    const sorted = [...next].sort((a, b) => b - a)
    setSearch({
      levels: sorted.length === 0 ? 'none' : sorted.length === 5 ? undefined : sorted.join(','),
    })
  }

  const toggleLevel = (level: JlptLevel) => {
    const has = levels.includes(level)
    const next = has ? levels.filter((l) => l !== level) : [...levels, level]
    if (next.length === 0) return
    setLevels(next)
  }

  // label click: select/deselect all levels
  const toggleAllLevels = () =>
    setLevels(levels.length === 5 ? [] : [5, 4, 3, 2, 1])

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">{L('Adjective antonyms', 'Tính từ trái nghĩa')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {L(
            'Learning adjectives in opposite pairs makes both stick. Click a word for its detail page.',
            'Học tính từ theo cặp trái nghĩa giúp nhớ lâu hơn. Nhấn vào từ để xem chi tiết.',
          )}
        </p>
      </div>
      <ChipGroup
        label={L('Level', 'Cấp độ')}
        onLabelClick={toggleAllLevels}
        labelTitle={L('select/deselect all JLPT levels', 'chọn/bỏ chọn tất cả cấp độ JLPT')}
      >
        {([5, 4, 3, 2, 1] as const).map((level) => (
          <Chip key={level} active={levels.includes(level)} onClick={() => toggleLevel(level)}>
            N{level}
          </Chip>
        ))}
      </ChipGroup>

      {pairs === null ? (
        <div className="py-12 text-center text-sm text-muted-foreground">{L('Loading…', 'Đang tải…')}</div>
      ) : (
        <>
          <div className="overflow-hidden rounded-lg border">
            <div className="grid grid-cols-2 border-b bg-muted/40 text-xs font-medium text-muted-foreground">
              <div className="p-2 pl-3">{L('Adjective', 'Tính từ')}</div>
              <div className="border-l p-2 pl-3">{L('Antonym', 'Trái nghĩa')}</div>
            </div>
            {pairs.paired.map(([left, right]) => (
              <div
                key={left.id}
                className="grid grid-cols-2 border-b border-border/60 last:border-b-0"
              >
                <AntonymCell word={left} />
                <div className="border-l border-border/60">
                  <AntonymCell word={right} />
                </div>
              </div>
            ))}
            {pairs.alone.slice(0, unpairedShown).map((word) => (
              <div
                key={word.id}
                className="grid grid-cols-2 border-b border-border/60 last:border-b-0"
              >
                <AntonymCell word={word} />
                <div className="border-l border-border/60">
                  <AntonymCell word={null} />
                </div>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>
              {L(
                `${pairs.paired.length} antonym pair${pairs.paired.length === 1 ? '' : 's'} · ${pairs.alone.length} without a known antonym`,
                `${pairs.paired.length} cặp trái nghĩa · ${pairs.alone.length} từ chưa có cặp`,
              )}
              {pairs.alone.length > unpairedShown &&
                L(` (showing ${unpairedShown})`, ` (đang hiện ${unpairedShown})`)}
            </span>
            {pairs.alone.length > unpairedShown && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setUnpairedShown((v) => v + UNPAIRED_PAGE)}
              >
                {L('Show More', 'Xem thêm')}
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  )
}
