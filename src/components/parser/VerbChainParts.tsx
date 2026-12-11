import { Fragment } from 'react'
import { GrammarRefChip } from '@/components/course/GrammarRef'
import type { WordPart } from '@/lib/data/parse-sentence'
import { L } from '@/lib/lang'
import { useGrammarIndex } from '@/lib/tori/grammar-index'

/** How a merged verb is built: 走っ + て + き + まし + た, each ending named and linked to its grammar point. */
export function VerbChainParts({ parts }: { parts: WordPart[] }) {
  const index = useGrammarIndex()
  return (
    <div>
      <h3 className="mb-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {L('Parts', 'Thành phần')}
      </h3>
      <div className="flex flex-wrap items-start gap-1.5">
        {parts.map((part, i) => (
          <Fragment key={`${i}:${part.surface}`}>
            {i > 0 && <span className="self-center text-xs text-muted-foreground">+</span>}
            <div className="min-w-0 space-y-1 rounded-md border px-2 py-1.5">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <span lang="ja" className="text-base leading-none">
                  {part.surface}
                </span>
                {part.base && (
                  <span lang="ja" className="text-xs text-muted-foreground">
                    ({part.base})
                  </span>
                )}
                {part.label && <span className="text-xs">{part.label}</span>}
              </div>
              {part.grammar?.map((id) => <GrammarRefChip key={id} id={id} index={index} compact />)}
            </div>
          </Fragment>
        ))}
      </div>
    </div>
  )
}
