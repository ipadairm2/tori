/* POS underlines and token ruby, shared by the parser and the shadow player. */
import type { ParsedWord, PosKey, TokenInfo } from '@/lib/data/parse-sentence'
import type { VocabEntry } from '@/lib/data/types'

const HAS_KANJI = /[㐀-䶿一-鿿]/u

/**
 * Underline style and shade per POS bucket, carried as a custom property so the same
 * value drives text-decoration-color normally AND border-bottom-color when
 * the flex-stack ruby is active (non-default furigana size) — decorations
 * can't propagate into that atomic inline box, so `.parser-underline` in
 * index.css redraws the line as a border. Second map: faded not-in-JLPT tint.
 */
export const POS_DECOR: Record<PosKey, string> = {
  verb: '[--pos-line:color-mix(in_oklab,var(--color-foreground)_100%,transparent)] decoration-solid [--pos-style:solid]',
  noun: '[--pos-line:color-mix(in_oklab,var(--color-foreground)_100%,transparent)] decoration-dotted [--pos-style:dotted]',
  adjective: '[--pos-line:color-mix(in_oklab,var(--color-foreground)_100%,transparent)] decoration-dashed [--pos-style:dashed]',
  adverb: '[--pos-line:color-mix(in_oklab,var(--color-foreground)_100%,transparent)] decoration-double [--pos-style:double] [--pos-width:3px]',
  particle: '[--pos-line:color-mix(in_oklab,var(--color-muted-foreground)_50%,transparent)] decoration-dotted',
  other: '[--pos-line:color-mix(in_oklab,var(--color-muted-foreground)_50%,transparent)] decoration-dotted',
}
export const POS_DECOR_FADED: Record<PosKey, string> = {
  verb: '[--pos-line:color-mix(in_oklab,var(--color-foreground)_35%,transparent)] decoration-solid [--pos-style:solid]',
  noun: '[--pos-line:color-mix(in_oklab,var(--color-foreground)_35%,transparent)] decoration-dotted [--pos-style:dotted]',
  adjective: '[--pos-line:color-mix(in_oklab,var(--color-foreground)_35%,transparent)] decoration-dashed [--pos-style:dashed]',
  adverb: '[--pos-line:color-mix(in_oklab,var(--color-foreground)_35%,transparent)] decoration-double [--pos-style:double] [--pos-width:3px]',
  particle: '',
  other: '',
}

export const UNDERLINE = 'parser-underline underline decoration-(--pos-line) underline-offset-4'

export function wordPosKey(word: ParsedWord): PosKey {
  if (word.isVerb) return 'verb'
  const pos = (word.entry as VocabEntry).pos
  if (pos === 'adj-i' || pos === 'adj-na') return 'adjective'
  if (pos === 'adverb') return 'adverb'
  if (pos === 'noun') return 'noun'
  if (pos === 'particle' || pos === 'conjunction') return 'particle'
  return 'other'
}

/** Surface text, with whole-word ruby when kuromoji supplied a reading. */
export function SegText({ text, token }: { text: string; token?: TokenInfo }) {
  if (token?.reading && token.reading !== text && HAS_KANJI.test(text)) {
    return (
      <ruby>
        {text}
        <rt>{token.reading}</rt>
      </ruby>
    )
  }
  return <>{text}</>
}
