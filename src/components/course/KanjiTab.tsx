import { memo, useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { RubyPair } from '@/components/course/ReadingFurigana'
import { Badge } from '@/components/ui/badge'
import { SearchBox } from '@/components/verbs/SearchBox'
import { normalizeQuery } from '@/lib/data/search'
import { useT } from '@/lib/tori/gloss'
import type { ChapterShard, KanjiGroup } from '@/lib/tori/types'

const MAX_READINGS_SHOWN = 4

function cleanReadings(readings: readonly string[] | undefined): { shown: string[]; extra: number } {
  if (!readings || readings.length === 0) return { shown: [], extra: 0 }
  const cleaned = [...new Set(readings.map((r) => r.replace(/^-|-$/g, '')).filter(Boolean))]
  return {
    shown: cleaned.slice(0, MAX_READINGS_SHOWN),
    extra: Math.max(0, cleaned.length - MAX_READINGS_SHOWN),
  }
}

export function KanjiTab({
  shard,
}: {
  shard: ChapterShard
  item?: string
  onItem?: (item: string | undefined) => void
}) {
  const [search, setSearch] = useState('')
  const query = normalizeQuery(search)

  const totalWords = useMemo(
    () => shard.kanji.reduce((sum, g) => sum + g.words.length, 0),
    [shard.kanji],
  )

  const filtered = useMemo(() => {
    if (!query) return shard.kanji
    return shard.kanji.filter((g) => {
      if (g.anchor.toLowerCase().includes(query)) return true
      if (g.hanviet?.toLowerCase().includes(query)) return true
      if (g.meaning?.en.toLowerCase().includes(query)) return true
      if (g.meaning?.vi.toLowerCase().includes(query)) return true
      if (g.onyomi?.some((r) => r.toLowerCase().includes(query))) return true
      if (g.kunyomi?.some((r) => r.toLowerCase().includes(query))) return true
      return g.words.some(
        (w) =>
          w.kanji.toLowerCase().includes(query) ||
          w.kana.toLowerCase().includes(query) ||
          w.hanviet.toLowerCase().includes(query) ||
          w.meaning.en.toLowerCase().includes(query) ||
          w.meaning.vi.toLowerCase().includes(query),
      )
    })
  }, [shard.kanji, query])

  if (shard.kanji.length === 0) {
    return (
      <div className="py-12 text-center text-sm text-muted-foreground">
        No kanji groups in this chapter.
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 flex-1 sm:max-w-sm">
          <SearchBox
            value={search}
            onChange={setSearch}
            placeholder="Filter kanji, readings, Han Viet, or meaning…"
          />
        </div>
        <p className="text-xs text-muted-foreground">
          {filtered.length === shard.kanji.length
            ? `${shard.kanji.length} kanji · ${totalWords} words`
            : `${filtered.length} of ${shard.kanji.length} kanji`}
        </p>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-lg border py-10 text-center text-sm text-muted-foreground">
          No matching kanji in Chapter {shard.chapter}.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filtered.map((group) => (
            <KanjiGroupCard key={group.id} group={group} />
          ))}
        </div>
      )}
    </div>
  )
}

const KanjiGroupCard = memo(function KanjiGroupCard({ group }: { group: KanjiGroup }) {
  const t = useT()
  const on = useMemo(() => cleanReadings(group.onyomi), [group.onyomi])
  const kun = useMemo(() => cleanReadings(group.kunyomi), [group.kunyomi])

  return (
    <section className="flex min-w-0 flex-col rounded-lg border bg-card">
      <div className="flex items-start gap-3 border-b p-3">
        <Link
          to="/kanji/$char"
          params={{ char: group.anchor }}
          title={`View details and stroke order for ${group.anchor}`}
          className="flex size-12 shrink-0 items-center justify-center rounded-md border bg-muted/40 text-3xl font-medium transition-colors duration-100 hover:border-primary/50 hover:bg-primary/5 hover:text-primary"
        >
          <span lang="ja">{group.anchor}</span>
        </Link>

        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {group.hanviet && (
              <Badge variant="secondary" className="rounded-md font-medium">
                {group.hanviet}
              </Badge>
            )}
            {group.meaning && (
              <span className="min-w-0 text-sm font-medium break-words">{t(group.meaning)}</span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1 text-xs">
            {on.shown.length > 0 && (
              <>
                <span className="text-[11px] font-medium text-muted-foreground uppercase">On</span>
                {on.shown.map((r) => (
                  <span
                    key={`on-${r}`}
                    lang="ja"
                    className="rounded border bg-muted/40 px-1.5 py-0.5 text-xs"
                  >
                    {r}
                  </span>
                ))}
                {on.extra > 0 && (
                  <span className="text-muted-foreground">+{on.extra}</span>
                )}
              </>
            )}

            {kun.shown.length > 0 && (
              <>
                <span
                  className={
                    on.shown.length > 0
                      ? 'ml-1.5 text-[11px] font-medium text-muted-foreground uppercase'
                      : 'text-[11px] font-medium text-muted-foreground uppercase'
                  }
                >
                  Kun
                </span>
                {kun.shown.map((r) => (
                  <span
                    key={`kun-${r}`}
                    lang="ja"
                    className="rounded border px-1.5 py-0.5 text-xs"
                  >
                    {r}
                  </span>
                ))}
                {kun.extra > 0 && (
                  <span className="text-muted-foreground">+{kun.extra}</span>
                )}
              </>
            )}

            {on.shown.length === 0 && kun.shown.length === 0 && (
              <span className="text-muted-foreground italic">No readings listed</span>
            )}
          </div>
        </div>
      </div>

      {group.words.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <tbody className="divide-y divide-border/60">
              {group.words.map((w, idx) => (
                <tr key={`${w.kanji}-${w.kana}-${idx}`} className="transition-colors duration-100 hover:bg-muted/30">
                  <td className="py-2 pr-2 pl-3 align-baseline whitespace-nowrap">
                    <RubyPair kanji={w.kanji} kana={w.kana} className="font-medium" />
                  </td>
                  <td className="py-2 pr-2 align-baseline">
                    <span className="break-words">{t(w.meaning)}</span>
                    {w.hanviet && (
                      <span className="ml-1.5 text-xs text-muted-foreground">({w.hanviet})</span>
                    )}
                  </td>
                  <td className="py-2 pr-3 pl-1 text-right align-baseline whitespace-nowrap">
                    {w.onkun && (
                      <span className="font-mono text-[11px] text-muted-foreground">{w.onkun}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
})
