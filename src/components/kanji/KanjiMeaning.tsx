import type { KanjiEntry } from '@/lib/data/types'

/** Hán Việt (when known) + the meaning, already in the app language.
 *  `detail` (the kanji page) keeps the English under the Vietnamese. */
export function KanjiMeaning({ entry, detail }: { entry: KanjiEntry; detail?: boolean }) {
  return (
    <>
      {entry.hv && <span className="mr-1.5 font-medium text-foreground">{entry.hv}</span>}
      {entry.meanings.join(', ')}
      {detail && entry.meaningsEn && (
        <span className="mt-1 block text-sm text-muted-foreground">{entry.meaningsEn.join(', ')}</span>
      )}
    </>
  )
}
