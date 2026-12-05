import { Link } from '@tanstack/react-router'
import { EntityPreview } from '@/components/preview/EntityPreview'
import type { WordBase } from '@/lib/data/types'
import { L } from '@/lib/lang'

export function CourseWordLinks({ word }: { word: Pick<WordBase, 'ch' | 'minna'> }) {
  if (!word.ch && !word.minna) return null
  return (
    <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted-foreground">
      {word.ch && (
        <EntityPreview target={{ kind: 'chapter', chapter: word.ch }}>
          <Link to="/course/$chapter" params={{ chapter: String(word.ch) }} className="text-primary hover:underline">
            {L(`Course · Chapter ${word.ch}`, `Giáo trình · Bài ${word.ch}`)}
          </Link>
        </EntityPreview>
      )}
      {word.minna && <span>Minna {word.minna}</span>}
    </div>
  )
}
