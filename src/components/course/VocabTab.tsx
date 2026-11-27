import { Fragment, useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronDown } from 'lucide-react'
import { Chip, ChipGroup } from '@/components/ui/chip'
import { ParseSentenceLink } from '@/components/verbs/ExampleSentences'
import { SearchBox } from '@/components/verbs/SearchBox'
import { foldVi, normalizeQuery } from '@/lib/data/search'
import { useT } from '@/lib/tori/gloss'
import type { ChapterShard, VocabEntry } from '@/lib/tori/types'
import { cn } from '@/lib/utils'

/** Kotodori's fine-grained pos tags folded into the filter chips. */
const POS_GROUPS = [
  { id: 'verb', label: 'Verb', match: (p: string) => p.startsWith('verb') },
  { id: 'noun', label: 'Noun', match: (p: string) => p === 'noun' || p === 'pronoun' },
  { id: 'adj', label: 'Adjective', match: (p: string) => p.startsWith('adj') },
  { id: 'adv', label: 'Adverb', match: (p: string) => p === 'adverb' },
  { id: 'other', label: 'Other', match: (p: string) => !/^(verb|noun|pronoun|adj|adverb)/.test(p) },
] as const

const POS_LABEL: Record<string, string> = {
  'verb-group1': 'Godan', 'verb-group2': 'Ichidan', 'verb-group3': 'Irregular',
  'adj-i': 'い-adj', 'adj-na': 'な-adj', noun: 'Noun', pronoun: 'Pronoun', adverb: 'Adverb',
  expression: 'Expression', suffix: 'Suffix', conjunction: 'Conjunction',
  interjection: 'Interjection', determiner: 'Determiner', unknown: '',
}

function matches(v: VocabEntry, q: string): boolean {
  if (!q) return true
  return [v.kanji, v.kana, v.meanings.en, v.meanings.vi].some((s) => foldVi(normalizeQuery(s ?? '')).includes(q))
}

export function VocabTab({ shard }: { shard: ChapterShard }) {
  const t = useT()
  const [q, setQ] = useState('')
  const [pos, setPos] = useState<string[]>([])
  const [open, setOpen] = useState<string | null>(null)

  const rows = useMemo(() => {
    const nq = foldVi(normalizeQuery(q))
    const groups = POS_GROUPS.filter((g) => pos.includes(g.id))
    return shard.vocab.filter((v) => matches(v, nq) && (groups.length === 0 || groups.some((g) => g.match(v.pos))))
  }, [shard.vocab, q, pos])

  const toggle = (id: string) => setPos((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))

  return (
    <div className="space-y-3">
      <SearchBox value={q} onChange={setQ} placeholder="Search this chapter's words, kana, or meaning…" />
      <ChipGroup label="Type" onLabelClick={() => setPos([])} labelTitle="clear the type filter">
        {POS_GROUPS.map((g) => (
          <Chip key={g.id} active={pos.includes(g.id)} onClick={() => toggle(g.id)}>
            {g.label}
          </Chip>
        ))}
      </ChipGroup>
      {rows.length === 0 ? (
        <div className="rounded-lg border border-dashed py-12 text-center text-sm text-muted-foreground">
          No words match.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th className="py-1.5 pr-2 font-medium">Word</th>
                <th className="py-1.5 pr-2 font-medium">Reading</th>
                <th className="py-1.5 pr-2 font-medium">Meaning</th>
                <th className="hidden py-1.5 pr-2 font-medium sm:table-cell">Type</th>
                <th className="w-6" />
              </tr>
            </thead>
            <tbody>
              {rows.map((v) => {
                const isOpen = open === v.id
                const hasMore = v.examples.length > 0
                return (
                  <Fragment key={v.id}>
                    <tr
                      className={cn('border-b border-border/60', hasMore && 'cursor-pointer hover:bg-muted/50')}
                      onClick={() => hasMore && setOpen(isOpen ? null : v.id)}
                    >
                      <td lang="ja" className="py-1.5 pr-2 text-base whitespace-nowrap">
                        {v.ref?.kind === 'verbs' ? (
                          <Link to="/verbs/$verbId" params={{ verbId: v.ref.id }} onClick={(e) => e.stopPropagation()} className="underline-offset-2 hover:underline">
                            {v.kanji}
                          </Link>
                        ) : v.ref ? (
                          <Link to="/vocab/$wordId" params={{ wordId: v.ref.id }} onClick={(e) => e.stopPropagation()} className="underline-offset-2 hover:underline">
                            {v.kanji}
                          </Link>
                        ) : (
                          v.kanji
                        )}
                      </td>
                      <td lang="ja" className="py-1.5 pr-2 whitespace-nowrap text-muted-foreground">
                        {v.kana !== v.kanji ? v.kana : ''}
                      </td>
                      <td className="py-1.5 pr-2">{t(v.meanings)}</td>
                      <td className="hidden py-1.5 pr-2 text-xs whitespace-nowrap text-muted-foreground sm:table-cell">
                        {POS_LABEL[v.pos] ?? v.pos}
                      </td>
                      <td className="py-1.5 text-muted-foreground">
                        {hasMore && (
                          <ChevronDown className={cn('size-3.5 transition-transform duration-100', isOpen && 'rotate-180')} />
                        )}
                      </td>
                    </tr>
                    {isOpen && (
                      <tr className="border-b border-border/60 bg-muted/30">
                        <td colSpan={5} className="px-2 py-2">
                          <ul className="space-y-1.5">
                            {v.examples.map((ex, i) => (
                              <li key={i}>
                                <span lang="ja">{ex.ja}</span>
                                <ParseSentenceLink ja={ex.ja} />
                                <div className="text-xs text-muted-foreground">{t(ex)}</div>
                              </li>
                            ))}
                          </ul>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        {rows.length} of {shard.vocab.length} words
      </p>
    </div>
  )
}
