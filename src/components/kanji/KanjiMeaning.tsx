import { useGloss } from '@/lib/tori/gloss'
import type { KanjiEntry } from '@/lib/data/types'

/** Hán Việt (when known) + the meaning in the chosen meaning language. */
export function KanjiMeaning({ entry }: { entry: KanjiEntry }) {
  const gloss = useGloss()
  return (
    <>
      {entry.hv && <span className="mr-1.5 font-medium text-foreground">{entry.hv}</span>}
      {gloss === 'vi' && entry.vi ? entry.vi : entry.meanings.join(', ')}
    </>
  )
}
