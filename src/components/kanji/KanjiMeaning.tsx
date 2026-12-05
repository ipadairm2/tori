import type { KanjiEntry } from '@/lib/data/types'
import { useGloss } from '@/lib/tori/gloss'
import { cn } from '@/lib/utils'

/** Monochrome Hán Việt tag rendered strictly in Vietnamese mode. */
export function HanVietTag({
  hv,
  className,
}: {
  hv?: string | null
  className?: string
}) {
  const gloss = useGloss()
  if (gloss !== 'vi' || !hv) return null
  return (
    <span
      lang="vi"
      className={cn(
        'inline-block border border-border/70 bg-muted/50 px-1.5 py-0.5 align-baseline font-mono text-[0.78em] leading-none font-semibold tracking-wide text-foreground uppercase',
        className,
      )}
    >
      {hv}
    </span>
  )
}

/** Kanji meaning strictly in the active app language; VI leads with Hán Việt. */
export function KanjiMeaning({ entry }: { entry: KanjiEntry; detail?: boolean }) {
  const gloss = useGloss()
  return (
    <>
      {gloss === 'vi' && entry.hv && <HanVietTag hv={entry.hv} className="mr-1.5" />}
      {entry.meanings.join(', ')}
    </>
  )
}
