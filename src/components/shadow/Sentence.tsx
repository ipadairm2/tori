import { POS_DECOR, POS_DECOR_FADED, SegText, UNDERLINE, wordPosKey } from '@/components/parser/pos-decor'
import type { ParsedSegment, ParsedWord } from '@/lib/data/parse-sentence'
import { cn } from '@/lib/utils'

/** One parsed cue: dictionary words are buttons, the rest is text. */
export function Sentence({
  text,
  segments,
  onSelect,
}: {
  text: string
  segments?: ParsedSegment[]
  onSelect: (word: ParsedWord) => void
}) {
  if (!segments) return <>{text}</>
  return segments.map((seg, i) => {
    const { word, token } = seg
    if (word) {
      return (
        <button
          key={i}
          type="button"
          data-word
          onClick={() => onSelect(word)}
          className={cn(
            'rounded-sm transition-colors duration-100 hover:bg-primary/15 focus-visible:bg-primary/15',
            UNDERLINE,
            POS_DECOR[wordPosKey(word)],
          )}
        >
          <SegText text={word.surface} token={token} />
        </button>
      )
    }
    const content = token && ['verb', 'noun', 'adjective', 'adverb'].includes(token.pos)
    return (
      <span key={i} className={cn(content && cn(UNDERLINE, POS_DECOR_FADED[token.pos]))}>
        <SegText text={seg.text} token={token} />
      </span>
    )
  })
}
