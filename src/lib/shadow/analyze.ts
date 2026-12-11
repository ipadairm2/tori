/** Runs the sentence parser's pipeline over every cue of a transcript. */
import { findVerbRowsBySurface, findVocabRowsBySurface } from '@/lib/data/ext-search'
import { loadTokenizer } from '@/lib/data/kuromoji'
import { loadVerbExtIndex, loadVerbLevels, loadVocabExtIndex, loadVocabLevels } from '@/lib/data/loader'
import {
  buildParserDicts,
  collectUnlinkedSurfaces,
  linkBeyondWords,
  segmentMixedSentence,
  tokensToSegments,
  type ParsedSegment,
} from '@/lib/data/parse-sentence'
import type { Cue } from './types'

/** bump when the parse output changes, so saved sessions re-analyze once (2: verb chain parts) */
export const ANALYSIS_VERSION = 2

export async function analyzeCues(
  cues: Cue[],
  onProgress: (done: number, total: number) => void,
): Promise<ParsedSegment[][]> {
  const [tokenizer, verbs, vocab] = await Promise.all([
    loadTokenizer(),
    loadVerbLevels([5, 4, 3, 2, 1]),
    loadVocabLevels([5, 4, 3, 2, 1]),
  ])
  const dicts = buildParserDicts(verbs, vocab)
  const lines: ParsedSegment[][] = []
  // shortcut: main thread, yielding every 25 cues; move to a Web Worker if long transcripts stutter.
  for (const cue of cues) {
    lines.push(segmentMixedSentence(cue.text, (chunk) => tokensToSegments(tokenizer.tokenize(chunk), dicts)))
    if (lines.length % 25 === 0) {
      onProgress(lines.length, cues.length)
      await new Promise((resolve) => setTimeout(resolve))
    }
  }
  const missed = collectUnlinkedSurfaces(lines.flat())
  if (missed.verbs.size + missed.words.size === 0) return lines
  try {
    const [verbRows, vocabRows] = await Promise.all([
      missed.verbs.size > 0 ? loadVerbExtIndex() : Promise.resolve([]),
      missed.words.size > 0 ? loadVocabExtIndex() : Promise.resolve([]),
    ])
    const verbHits = findVerbRowsBySurface(verbRows, missed.verbs)
    const vocabHits = findVocabRowsBySurface(vocabRows, missed.words, missed.readings, {
      counters: missed.counters,
      kanaNative: missed.kanaNative,
    })
    return lines.map((line) => linkBeyondWords(line, verbHits, vocabHits.entries, vocabHits.alternates))
  } catch {
    return lines // no Beyond links is a degraded state, not an error
  }
}
