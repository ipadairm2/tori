import { memo, useMemo, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { GlossToggle } from '@/components/course/GlossToggle'
import { RubyPair } from '@/components/course/ReadingFurigana'
import { BackButton } from '@/components/layout/BackButton'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { SearchBox } from '@/components/verbs/SearchBox'
import { normalizeQuery } from '@/lib/data/search'
import { useT } from '@/lib/tori/gloss'
import type { HomophoneGroup } from '@/lib/tori/types'

export function HomophonesView({ groups }: { groups: HomophoneGroup[] }) {
  const t = useT()
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const query = normalizeQuery(search)

  const filtered = useMemo(() => {
    if (!query) return groups
    return groups.filter((g) => {
      if (g.reading.toLowerCase().includes(query)) return true
      return g.words.some(
        (w) =>
          w.kanji.toLowerCase().includes(query) ||
          w.meaning.en.toLowerCase().includes(query) ||
          w.meaning.vi.toLowerCase().includes(query),
      )
    })
  }, [groups, query])

  const selected = useMemo(
    () => (selectedId ? groups.find((g) => g.id === selectedId) ?? null : null),
    [groups, selectedId],
  )

  const totalWords = useMemo(
    () => groups.reduce((sum, g) => sum + g.words.length, 0),
    [groups],
  )

  return (
    <div className="space-y-5">
      <header className="space-y-2">
        <BackButton fallback="/reference" label="Reference" />
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h1 className="text-2xl font-semibold">
              Homophones{' '}
              <span lang="ja" className="text-base font-normal text-muted-foreground">
                同音異義語
              </span>
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Words that share the same reading but differ in kanji or meaning.
            </p>
          </div>
          <GlossToggle />
        </div>
      </header>

      {selected ? (
        <div className="space-y-4">
          <Button variant="ghost" size="sm" onClick={() => setSelectedId(null)}>
            <ArrowLeft className="size-3.5" />
            Back to List
          </Button>

          <section className="space-y-4 rounded-lg border bg-card p-5">
            <div className="space-y-1 text-center">
              <div className="text-xs font-medium text-muted-foreground uppercase">
                Shared Reading
              </div>
              <div lang="ja" className="text-3xl font-semibold">
                {selected.reading}
              </div>
              <div className="text-xs text-muted-foreground">
                {selected.words.length} words share this reading
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {selected.words.map((w) => (
                <div
                  key={w.vocabId}
                  className="flex min-w-0 flex-col gap-1.5 rounded-md border bg-muted/30 p-3.5"
                >
                  <div className="text-xl font-semibold">
                    <RubyPair kanji={w.kanji} kana={selected.reading} />
                  </div>
                  <div className="text-sm">{t(w.meaning)}</div>
                  <div lang="ja" className="text-xs text-muted-foreground">
                    {selected.reading}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 flex-1 sm:max-w-sm">
              <SearchBox
                value={search}
                onChange={setSearch}
                placeholder="Search reading, kanji, or meaning…"
              />
            </div>
            <p className="text-xs text-muted-foreground">
              {filtered.length === groups.length
                ? `${groups.length} groups · ${totalWords} words`
                : `${filtered.length} of ${groups.length} groups`}
            </p>
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-lg border py-10 text-center text-sm text-muted-foreground">
              No matching homophone groups.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {filtered.map((group) => (
                <GroupCard key={group.id} group={group} onSelect={setSelectedId} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}

const GroupCard = memo(function GroupCard({
  group,
  onSelect,
}: {
  group: HomophoneGroup
  onSelect: (id: string) => void
}) {
  const t = useT()
  return (
    <button
      type="button"
      onClick={() => onSelect(group.id)}
      className="flex min-w-0 flex-col gap-3 rounded-lg border bg-card p-3.5 text-left transition-colors duration-100 hover:border-primary/50 hover:bg-muted/30"
    >
      <div className="flex items-center justify-between gap-2">
        <span lang="ja" className="text-xl font-semibold">
          {group.reading}
        </span>
        <Badge variant="secondary" className="rounded-md font-normal">
          {group.words.length} words
        </Badge>
      </div>

      <ul className="divide-y divide-border/60 text-sm">
        {group.words.map((w) => (
          <li
            key={w.vocabId}
            className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 py-1.5 first:pt-0 last:pb-0"
          >
            <RubyPair kanji={w.kanji} kana={group.reading} className="font-medium" />
            <span className="text-xs text-muted-foreground">{t(w.meaning)}</span>
          </li>
        ))}
      </ul>
    </button>
  )
})
