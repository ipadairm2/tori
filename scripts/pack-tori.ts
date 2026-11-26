/**
 * Packs the Kotodori course content (content/kotodori/data, copied verbatim
 * from the Kotodori app) into chapter-sharded runtime files under
 * public/data/tori/, fetched on demand like every other dataset
 * (src/lib/tori/loader.ts). Chapter is the shard key: N5 = 1–14, N4 = 15–33.
 * Shapes are declared in src/lib/tori/types.ts — keep them in sync.
 *
 * Usage: bun scripts/pack-tori.ts
 */
import { mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { writeJsonGz } from './lib/gzip-out'

const SRC = join(import.meta.dirname, '..', 'content', 'kotodori', 'data')
const OUT = join(import.meta.dirname, '..', 'public', 'data', 'tori')

type Row = Record<string, any>
const json = (p: string): any => JSON.parse(readFileSync(join(SRC, p), 'utf8'))
// A variable specifier keeps tsc -b from type-checking the content modules
// (they import Kotodori's '@/types' paths, which don't exist here).
const mod = (p: string): Promise<Row> => import(pathToFileURL(join(SRC, p)).href as string)

const CHAPTERS = Array.from({ length: 33 }, (_, i) => i + 1)
const levelOf = (ch: number) => (ch <= 14 ? 'N5' : 'N4') as 'N5' | 'N4'
const pad = (n: number) => String(n).padStart(2, '0')

rmSync(OUT, { recursive: true, force: true })
mkdirSync(join(OUT, 'ref'), { recursive: true })
mkdirSync(join(OUT, 'exams'), { recursive: true })

// ---- course (per chapter) ----
const vocab = { N5: json('n5/vocabulary.json') as Row[], N4: json('n4/vocabulary.json') as Row[] }
const grammar = { N5: json('n5/grammar.json') as Row[], N4: json('n4/grammar.json') as Row[] }
const kanji = { N5: json('n5/kanji.json').chapters as Row[], N4: json('n4/kanji.json').chapters as Row[] }
const { readingPassages } = await mod('reading-passages.ts')
const { readingContexts } = await mod('reading-contexts.ts')
const { readingGuides, readingChapterPages } = await mod('reading-guides.ts')
const { practiceReadings } = await mod('reading-practice.ts')

const index: Row[] = []
const seen = { vocab: 0, grammar: 0, kanjiGroups: 0, guides: 0, practice: 0, passages: 0 }
for (const ch of CHAPTERS) {
  const lv = levelOf(ch)
  const kanjiCh = kanji[lv].find((k) => k.chapter === ch)
  const breakdownFile = join(SRC, 'breakdowns', `${ch}.json`)
  const passageKeys = Object.keys(readingPassages).filter((k) => k.startsWith(`${ch}-`))
  const shard = {
    chapter: ch,
    level: lv,
    vocab: vocab[lv].filter((v) => v.chapter === ch),
    grammar: grammar[lv].filter((g) => g.chapter === ch),
    kanji: kanjiCh?.groups ?? [],
    reading: {
      pages: readingChapterPages[ch] ?? null,
      passages: Object.fromEntries(passageKeys.map((k) => [k, readingPassages[k]])),
      contexts: Object.fromEntries(passageKeys.flatMap((k) => (readingContexts[k] ? [[k, readingContexts[k]]] : []))),
      guides: (readingGuides as Row[]).filter((g) => g.chapter === ch),
      practice: (practiceReadings as Row[]).filter((r) => r.chapter === ch),
      breakdowns: readdirSync(join(SRC, 'breakdowns')).includes(`${ch}.json`)
        ? JSON.parse(readFileSync(breakdownFile, 'utf8'))
        : [],
    },
  }
  writeJsonGz(join(OUT, `ch-${pad(ch)}.json.gz`), shard)
  seen.vocab += shard.vocab.length
  seen.grammar += shard.grammar.length
  seen.kanjiGroups += shard.kanji.length
  seen.guides += shard.reading.guides.length
  seen.practice += shard.reading.practice.length
  seen.passages += passageKeys.length
  index.push({
    chapter: ch,
    level: lv,
    counts: {
      vocab: shard.vocab.length,
      grammar: shard.grammar.length,
      kanji: shard.kanji.length,
      reading: passageKeys.length + shard.reading.practice.length,
    },
    // first grammar patterns as a one-line preview on the chapter list
    preview: shard.grammar.slice(0, 3).map((g) => g.pattern),
  })
}

// Words from the Minna list carry no textbook chapter: kept, bucketed by level.
const extra = { N5: vocab.N5.filter((v) => v.chapter == null), N4: vocab.N4.filter((v) => v.chapter == null) }
writeJsonGz(join(OUT, 'vocab-extra-n5.json.gz'), extra.N5)
writeJsonGz(join(OUT, 'vocab-extra-n4.json.gz'), extra.N4)

writeJsonGz(join(OUT, 'index.json.gz'), {
  chapters: index,
  grammarCategories: { N5: json('n5/grammar-categories.json'), N4: json('n4/grammar-categories.json') },
  extraVocabCounts: { N5: extra.N5.length, N4: extra.N4.length },
})

// ---- reference material (non-chapter) ----
const refJson: Record<string, string> = {
  counters: 'n5/counters.json',
  homophones: 'n5/homophones.json',
  'verb-forms-n5': 'n5/verb-forms.json',
  'verb-forms-n4': 'n4/verb-forms.json',
  radicals: 'radicals.json',
  'radical-names': 'radical-names.json',
  hanviet: 'hanviet-dictionary.json',
  'kanji-readings': 'kanji-readings.json',
  'onyomi-rules': 'onyomi-rules.json',
  'furigana-map': 'furigana-map.json',
  'reading-furigana': 'reading-furigana.json',
  'reading-words': 'reading-words.json',
  'verb-index': 'verb-index.json',
}
for (const [name, p] of Object.entries(refJson)) writeJsonGz(join(OUT, 'ref', `${name}.json.gz`), json(p))
const refMods: Record<string, string> = {
  transitivity: 'transitivity.ts',
  usage: 'usage.ts',
  'verb-traps': 'verb-traps.ts',
  'sentence-breakdowns': 'sentence-breakdowns.ts',
}
for (const [name, p] of Object.entries(refMods)) {
  const m = await mod(p)
  // functions don't serialize; keep only data exports
  const data = Object.fromEntries(Object.entries(m).filter(([, v]) => typeof v !== 'function'))
  writeJsonGz(join(OUT, 'ref', `${name}.json.gz`), data)
}

// ---- exams (one file per paper, fetched only on the exam pages) ----
let examFiles = 0
for (const f of readdirSync(join(SRC, 'exams'))) {
  if (!f.endsWith('.json')) continue
  writeJsonGz(join(OUT, 'exams', f.replace(/\.json$/, '.json.gz')), json(`exams/${f}`))
  examFiles++
}

// ---- self-check: nothing dropped in the migration ----
const assert = (cond: boolean, msg: string) => {
  if (!cond) throw new Error(`pack-tori: ${msg}`)
}
const totalVocab = vocab.N5.length + vocab.N4.length
assert(seen.vocab + extra.N5.length + extra.N4.length === totalVocab, `vocab ${seen.vocab}+extra ≠ ${totalVocab}`)
assert(seen.grammar === grammar.N5.length + grammar.N4.length, `grammar ${seen.grammar}`)
assert(seen.kanjiGroups === [...kanji.N5, ...kanji.N4].reduce((n, c) => n + c.groups.length, 0), 'kanji groups')
assert(seen.guides === readingGuides.length, `guides ${seen.guides}/${readingGuides.length}`)
assert(seen.practice === practiceReadings.length, `practice ${seen.practice}/${practiceReadings.length}`)
assert(seen.passages === Object.keys(readingPassages).length, 'passages')
console.log(
  `pack-tori: 33 chapters · vocab ${totalVocab} (${extra.N5.length + extra.N4.length} unchaptered) · grammar ${seen.grammar} · kanji groups ${seen.kanjiGroups} · passages ${seen.passages} · guides ${seen.guides} · practice ${seen.practice} · ${examFiles} exam files`,
)
