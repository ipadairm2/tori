import { useGloss } from '@/lib/tori/gloss'
import type { KanjiEntry } from '@/lib/data/types'

/** Hán Việt (when known) + the meaning in the chosen meaning language.
 *  `detail` (the kanji page) keeps the English under the Vietnamese. */
export function KanjiMeaning({ entry, detail }: { entry: KanjiEntry; detail?: boolean }) {
  const gloss = useGloss()
  const vi = gloss === 'vi' ? entry.vi : undefined
  return (
    <>
      {entry.hv && <span className="mr-1.5 font-medium text-foreground">{entry.hv}</span>}
      {vi ?? entry.meanings.join(', ')}
      {detail && vi && (
        <span className="mt-1 block text-sm text-muted-foreground">{entry.meanings.join(', ')}</span>
      )}
    </>
  )
}
