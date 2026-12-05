import { useWordGloss } from '@/components/verbs/word-gloss'
import { Link } from '@tanstack/react-router'
import { EntityPreview } from '@/components/preview/EntityPreview'
import { Furigana } from '@/components/verbs/Furigana'
import type { VocabEntry } from '@/lib/data/types'

export function RelatedWords({ title, words }: { title: string; words: VocabEntry[] }) {
  const meaning = useWordGloss()
  if (words.length === 0) return null
  return (
    <section>
      <h2 className="mb-2 text-lg font-semibold">{title}</h2>
      {/* explicit cols: an implicit auto column would grow past the viewport on long glosses */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {words.map((word) => (
          <EntityPreview
            key={word.id}
            target={{ kind: 'vocab', id: word.id, prefill: word }}
          >
            <Link
              to="/vocab/$wordId"
              params={{ wordId: word.id }}
              className="fx flex items-baseline gap-3 rounded-md border p-3"
            >
              <Furigana segments={word.furigana} className="text-xl" />
              <span className="truncate text-sm text-muted-foreground">
                {meaning(word)}
              </span>
            </Link>
          </EntityPreview>
        ))}
      </div>
    </section>
  )
}
