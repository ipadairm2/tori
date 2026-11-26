import { Link } from '@tanstack/react-router'
import type { WordBase } from '@/lib/data/types'

export function CourseWordLinks({ word }: { word: Pick<WordBase, 'ch' | 'minna'> }) {
  if (!word.ch && !word.minna) return null
  return (
    <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted-foreground">
      {word.ch && (
        <Link to="/course/$chapter" params={{ chapter: String(word.ch) }} className="text-primary hover:underline">
          Course · Chapter {word.ch}
        </Link>
      )}
      {word.minna && <span>Minna {word.minna}</span>}
    </div>
  )
}
