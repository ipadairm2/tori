import { useGloss } from '@/lib/tori/gloss'
import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import type { WordSense } from '@/lib/data/types'
import { L } from '@/lib/lang'
import { cn } from '@/lib/utils'
import { ExampleJa, ParseSentenceLink } from './ExampleSentences'
import { useExampleGloss } from './word-gloss'

/**
 * Numbered dictionary senses; a row expands to show the full gloss list and
 * that sense's own example sentences.
 */
export function MeaningsAccordion({ senses, vi }: { senses: WordSense[]; vi?: string }) {
  const [open, setOpen] = useState<number | null>(null)
  const language = useGloss()
  const translate = useExampleGloss()
  const viMeaning = language === 'vi' ? vi : undefined
  if (senses.length === 0 && !viMeaning) return null

  return (
    <section>
      <h2 className="mb-2 text-lg font-semibold">{L('Meanings', 'Nghĩa')}</h2>
      {viMeaning && (
        <p lang="vi" className="text-lg font-medium">
          {viMeaning}
        </p>
      )}
      {viMeaning && senses.length > 0 && !senses[0].glossEn && (
        <h3 className="mt-3 mb-1 text-xs text-muted-foreground">Nghĩa tiếng Anh</h3>
      )}
      <div className={cn('divide-y divide-border/60 rounded-lg border', senses.length === 0 && 'hidden')}>
        {senses.map((sense, i) => {
          const isOpen = open === i
          const expandable = sense.examples.length > 0 || sense.gloss.length > 1
          return (
            <div key={i}>
              <button
                type="button"
                onClick={() => expandable && setOpen(isOpen ? null : i)}
                className={cn(
                  'flex w-full items-baseline gap-3 p-3 text-left text-sm',
                  expandable && 'transition-colors duration-100 hover:bg-muted/50',
                )}
                aria-expanded={isOpen}
              >
                <span className="shrink-0 text-xs text-muted-foreground">{i + 1}.</span>
                <span className="min-w-0 flex-1 font-medium">
                  {isOpen ? sense.gloss.join('; ') : sense.gloss[0]}
                  {!isOpen && sense.gloss.length > 1 && (
                    <span className="font-normal text-muted-foreground">
                      {' '}
                      {L(`+${sense.gloss.length - 1} more`, `+${sense.gloss.length - 1} nữa`)}
                    </span>
                  )}
                  {/* Vietnamese leads, the English senses stay visible (decision 79) */}
                  {sense.glossEn && (
                    <span lang="en" className="mt-0.5 block text-xs font-normal text-muted-foreground">
                      {sense.glossEn.join('; ')}
                    </span>
                  )}
                </span>
                {expandable && (
                  <ChevronDown
                    className={cn(
                      'size-4 shrink-0 self-center text-muted-foreground transition-transform duration-100',
                      isOpen && 'rotate-180',
                    )}
                  />
                )}
              </button>
              {isOpen && sense.examples.length > 0 && (
                // top padding keeps the first line's ruby clear of the header
                <div className="space-y-3 px-3 pt-2 pb-3 pl-9">
                  {sense.examples.map((ex, j) => (
                    <div key={j} className="text-sm">
                      <p className="text-lg leading-loose">
                        <ExampleJa example={ex} />
                        <ParseSentenceLink ja={ex.ja} />
                      </p>
                      <p className="mt-0.5 leading-relaxed text-muted-foreground">{translate(ex)}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}
