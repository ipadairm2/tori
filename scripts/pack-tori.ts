/**
 * Packs the Kotodori course content (content/kotodori/data, copied verbatim
 * from the Kotodori app) into chapter-sharded runtime files under
 * public/data/tori/, fetched on demand like every other dataset
 * (src/lib/tori/loader.ts). Chapter is the shard key: N5 = 1–14, N4 = 15–33.
 * Shapes are declared in src/lib/tori/types.ts — keep them in sync.
 *
 * Usage: bun scripts/pack-tori.ts
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { gunzipSync } from 'node:zlib'
import { toRomaji } from 'wanakana'
import { writeJsonGz } from './lib/gzip-out'
import { applyContentFixes, carryFurigana, parseContentFixes } from './lib/tori-content-fixes'
import { applyCorrections, parseCorrections } from './lib/tori-corrections'
import { alignFurigana, buildIndex, matchWord, sentenceFurigana, type LexRow } from './lib/tori-match'
import { EXAMPLE_SHARDS, exampleShard } from '../src/lib/tori/shards'

const SRC = join(import.meta.dirname, '..', 'content', 'kotodori', 'data')
const OUT = join(import.meta.dirname, '..', 'public', 'data', 'tori')

type Row = Record<string, any>
// review fixes for everything except vocabulary, applied as each file is read
const contentFixes = parseContentFixes(readFileSync(join(import.meta.dirname, '..', 'content', 'tori', 'content-corrections.tsv'), 'utf8'))
// maps keyed by whole sentences: corrected sentences need their own entries
const FURIGANA_MAPS = ['exams/exam-furigana.json', 'reading-furigana.json']
const json = (p: string): any => {
  const data = applyContentFixes(p, JSON.parse(readFileSync(join(SRC, p), 'utf8')), contentFixes)
  return FURIGANA_MAPS.includes(p) ? carryFurigana(data, contentFixes) : data
}
// A variable specifier keeps tsc -b from type-checking the content modules
// (they import Kotodori's '@/types' paths, which don't exist here).
const mod = async (p: string): Promise<Row> =>
  applyContentFixes(p, { ...((await import(pathToFileURL(join(SRC, p)).href as string)) as Row) }, contentFixes)

const CHAPTERS = Array.from({ length: 33 }, (_, i) => i + 1)
const levelOf = (ch: number) => (ch <= 14 ? 'N5' : 'N4') as 'N5' | 'N4'
const pad = (n: number) => String(n).padStart(2, '0')

rmSync(OUT, { recursive: true, force: true })
mkdirSync(join(OUT, 'ref'), { recursive: true })
mkdirSync(join(OUT, 'exams'), { recursive: true })

// ---- course (per chapter) ----
const vocab = { N5: json('n5/vocabulary.json') as Row[], N4: json('n4/vocabulary.json') as Row[] }
// review fixes first, so the chapters, the dictionary join and the added words all see them
applyCorrections(
  [...vocab.N5, ...vocab.N4],
  parseCorrections(readFileSync(join(import.meta.dirname, '..', 'content', 'tori', 'vocab-corrections.tsv'), 'utf8')),
)
const grammar = { N5: json('n5/grammar.json') as Row[], N4: json('n4/grammar.json') as Row[] }
const kanji = { N5: json('n5/kanji.json').chapters as Row[], N4: json('n4/kanji.json').chapters as Row[] }
const { readingPassages } = await mod('reading-passages.ts')
const { readingContexts } = await mod('reading-contexts.ts')
const { readingGuides, readingChapterPages } = await mod('reading-guides.ts')
const { practiceReadings } = await mod('reading-practice.ts')

// ---- unified lexicon: join every Kotodori word onto mono's word ids ----
const DATA = join(import.meta.dirname, '..', 'src', 'data')
const PUB = join(import.meta.dirname, '..', 'public', 'data')
const lex: LexRow[] = []
for (const kind of ['verbs', 'vocab'] as const) {
  for (const level of [5, 4, 3, 2, 1]) {
    for (const w of JSON.parse(readFileSync(join(DATA, kind, `n${level}.json`), 'utf8')) as Row[])
      lex.push({ id: w.id, kind, kanji: w.kanji, kana: w.kana, level, gloss: (w.senses?.length ? w.senses.flatMap((s: Row) => s.gloss) : w.gloss).join(';') })
  }
  const ext = JSON.parse(gunzipSync(readFileSync(join(PUB, `${kind}-ext`, 'index.json.gz'))).toString()) as unknown[][]
  for (const r of ext) lex.push({ id: String(r[0]), kind, kanji: r[1] as string, kana: r[2] as string, level: 0, gloss: String(r[3] ?? '') })
}
const lexIdx = buildIndex(lex)
// joins checked by hand whose English wording differs from the dictionary's
const keep: Record<string, string> = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'content', 'tori', 'join-keep.json'), 'utf8'))
const byId = new Map(lex.map((r) => [r.id, r]))
const allVocab = [...vocab.N5, ...vocab.N4]
const chapteredKeys = new Set(allVocab.filter((v) => v.chapter != null).map((v) => `${v.kanji}|${v.kana}`))
const lexWords: Record<string, { vi?: string; ch?: number; minna?: number }> = {}
const refs = new Map<string, { id: string; kind: 'verbs' | 'vocab' }>()
const toriWords: Record<'N5' | 'N4', Row[]> = { N5: [], N4: [] }
const audit: string[] = ['kotodoriId\tword\treading\tminna\tdecision\tmonoId']
const KANJI_CHAR = /[㐀-䶿一-鿿]/g
const POS: Record<string, string> = {
  noun: 'noun', pronoun: 'pronoun', adverb: 'adverb', 'adj-i': 'adj-i', 'adj-na': 'adj-na',
  expression: 'expression', suffix: 'suffix', conjunction: 'conjunction', interjection: 'interjection',
}
for (const v of allVocab) {
  const hit = byId.get(keep[v.id]) ?? matchWord(lexIdx, v.kanji, v.kana, { en: v.meanings.en })
  if (hit) {
    refs.set(v.id, { id: hit.id, kind: hit.kind })
    const e = (lexWords[hit.id] ??= {})
    e.vi ??= v.meanings.vi || undefined
    if (v.chapter != null) e.ch = Math.min(e.ch ?? 99, v.chapter)
    if (v.minna != null) e.minna = Math.min(e.minna ?? 99, v.minna)
  }
  if (v.chapter != null) continue
  // chapterless (Minna-list) words: keep only what the merged app doesn't already have
  const decision = chapteredKeys.has(`${v.kanji}|${v.kana}`) ? 'drop: course word' : hit ? 'drop: in dictionary' : 'add'
  audit.push([v.id, v.kanji, v.kana, v.minna ?? '', decision, hit?.id ?? ''].join('\t'))
  if (decision !== 'add') continue
  const [lv, num] = v.id.split('_') // n5_0001 → 9050001: stable, outside JMdict's id range
  const id = String(9_000_000 + Number(lv.slice(1)) * 10_000 + Number(num))
  const examples = v.examples.map((x: Row) => ({ ja: x.ja, en: x.en, vi: x.vi || undefined }))
  const gloss = [v.meanings.en || v.meanings.vi]
  toriWords[v.jlptLevel as 'N5' | 'N4'].push({
    id, kanji: v.kanji, kana: v.kana, romaji: toRomaji(v.kana),
    furigana: alignFurigana(v.kanji, v.kana),
    gloss, jlpt: v.jlptLevel === 'N5' ? 5 : 4, common: true, examples, senses: [{ gloss, examples }],
    kanjiChars: [...new Set(v.kanji.match(KANJI_CHAR) ?? [])],
    // verbs never go in as 'verb': the conjugation engine needs a dictionary form + class
    pos: POS[v.pos] ?? 'other',
    vi: v.meanings.vi || undefined, minna: v.minna,
  })
  refs.set(v.id, { id, kind: 'vocab' })
}
// course sentences for the dictionary word each Kotodori word joined (added words carry their own)
const examples = new Map<string, Map<string, Row>>()
for (const v of allVocab) {
  const ref = refs.get(v.id)
  if (!ref || ref.id.startsWith('9')) continue
  const byJa = examples.get(ref.id) ?? new Map<string, Row>()
  examples.set(ref.id, byJa)
  for (const x of v.examples as Row[])
    byJa.set(x.ja, { ja: x.ja, en: x.en, vi: x.vi || undefined, f: x.kana ? sentenceFurigana(x.ja, x.kana) : undefined })
}
const exampleShards: Record<string, Row> = {}
for (const [id, byJa] of examples) if (byJa.size) (exampleShards[exampleShard(id)] ??= {})[id] = [...byJa.values()]
mkdirSync(join(OUT, 'examples'), { recursive: true })
// every shard exists, even empty, so a word page never meets a 404
for (let i = 0; i < EXAMPLE_SHARDS; i++) {
  const shard = exampleShard(String(i))
  writeJsonGz(join(OUT, 'examples', `${shard}.json.gz`), exampleShards[shard] ?? {})
}
console.log(`pack-tori: course examples on ${examples.size} dictionary words`)
writeJsonGz(join(OUT, 'words-n5.json.gz'), toriWords.N5)
writeJsonGz(join(OUT, 'words-n4.json.gz'), toriWords.N4)
writeFileSync(join(import.meta.dirname, '..', 'content', 'tori', 'extras-audit.tsv'), audit.join('\n') + '\n')

// kanji: Hán Việt + Vietnamese meaning + first chapter, applied to mono's kanji rows by character
const hanviet = json('hanviet-dictionary.json') as Record<string, string>
const kanjiReadings = json('kanji-readings.json') as Record<string, { meanings?: { vi?: string } }>
const lexKanji: Record<string, { hv?: string; vi?: string; ch?: number }> = {}
for (const [c, hv] of Object.entries(hanviet)) lexKanji[c] = { hv }
for (const [c, r] of Object.entries(kanjiReadings)) if (r.meanings?.vi) (lexKanji[c] ??= {}).vi ??= r.meanings.vi
for (const lv of ['N5', 'N4'] as const)
  for (const chObj of kanji[lv])
    for (const g of chObj.groups as Row[]) {
      if ([...g.anchor].length !== 1) continue
      const e = (lexKanji[g.anchor] ??= {})
      if (g.hanviet) e.hv = g.hanviet
      if (g.meaning?.vi) e.vi = g.meaning.vi
      e.ch = Math.min(e.ch ?? 99, chObj.chapter)
    }

// grammar: Kotodori grammar id → mono grammar slug (content/tori/grammar-map.json, curated)
const grammarMapFile = join(import.meta.dirname, '..', 'content', 'tori', 'grammar-map.json')
const grammarMap: Record<string, string | null> = existsSync(grammarMapFile) ? JSON.parse(readFileSync(grammarMapFile, 'utf8')) : {}
const lexGrammar: Record<string, { id: string; ch: number }[]> = {}
const grammarIndex: Record<
  string,
  { ch: number; level: 'N5' | 'N4'; num: string; pattern: string; meaning: { en: string; vi: string }; slug?: string }
> = {}
for (const lv of ['N5', 'N4'] as const) {
  for (const g of grammar[lv]) {
    const slug = grammarMap[g.id] ?? undefined
    if (slug) (lexGrammar[slug] ??= []).push({ id: g.id, ch: g.chapter })
    grammarIndex[g.id] = {
      ch: g.chapter,
      level: lv,
      num: String(g.num),
      pattern: g.pattern,
      meaning: g.meaning,
      ...(slug ? { slug } : {}),
    }
  }
}
writeJsonGz(join(OUT, 'lexicon.json.gz'), { words: lexWords, kanji: lexKanji, grammar: lexGrammar })
writeJsonGz(join(OUT, 'grammar-index.json.gz'), grammarIndex)

// ---- Vietnamese mode (content/tori/vi, machine translated): per-level overlays the loader
// applies only when the app language is Vietnamese (src/lib/data/vi.ts) ----
const VI_SRC = join(import.meta.dirname, '..', 'content', 'tori', 'vi')
const viContent = <T>(name: string): Record<string, T> =>
  existsSync(join(VI_SRC, name)) ? JSON.parse(readFileSync(join(VI_SRC, name), 'utf8')) : {}
const viAll = <T>(kind: string): Record<string, T> =>
  Object.assign({}, ...[5, 4, 3, 2, 1].map((l) => viContent<T>(`${kind}-n${l}.json`)))
mkdirSync(join(OUT, 'vi', 'kanji-words'), { recursive: true })
// translations are keyed once across levels; each overlay file takes what its own rows need
const viWords = viAll<string[]>('words')
const viExamples = viAll<string>('examples')
for (const kind of ['verbs', 'vocab'] as const) {
  for (const level of [5, 4, 3, 2, 1]) {
    const rows = JSON.parse(readFileSync(join(DATA, kind, `n${level}.json`), 'utf8')) as Row[]
    const words: Record<string, string[]> = {}
    const ex: Record<string, string> = {}
    for (const w of rows) {
      if (viWords[`${kind}:${w.id}`]) words[w.id] = viWords[`${kind}:${w.id}`]
      for (const e of [...w.examples, ...(w.senses ?? []).flatMap((s: Row) => s.examples)] as Row[])
        if (viExamples[e.ja]) ex[e.ja] = viExamples[e.ja]
    }
    writeJsonGz(join(OUT, 'vi', `${kind}-n${level}.json.gz`), { words, examples: ex })
  }
}
writeJsonGz(join(OUT, 'vi', 'kanji.json.gz'), viContent<string>('kanji.json'))
for (const level of [5, 4, 3, 2, 1])
  writeJsonGz(join(OUT, 'vi', `grammar-n${level}.json.gz`), viContent(`grammar-n${level}.json`))
// the kanji page's word table carries its own English gloss: one small map per shard
for (let n = 0; ; n++) {
  const file = join(PUB, 'kanji-words', `${n}.json.gz`)
  if (!existsSync(file)) break
  const shardRows = Object.values(JSON.parse(gunzipSync(readFileSync(file)).toString()) as Record<string, unknown[][]>).flat()
  const out: Record<string, string> = {}
  for (const [id, isVerb, , kana] of shardRows as [string, 0 | 1, number, string][]) {
    const key = `${isVerb ? 'verbs' : 'vocab'}:${id}`
    // a course meaning belongs to the noun, not its する verb (same rule as src/lib/data/vi.ts)
    const course = isVerb && kana.endsWith('する') && kana !== 'する' ? undefined : lexWords[id]?.vi
    const meaning = course ?? viWords[key]?.slice(0, 3).join('; ')
    if (meaning) out[key] = meaning
  }
  writeJsonGz(join(OUT, 'vi', 'kanji-words', `${n}.json.gz`), out)
}
console.log(`pack-tori: Vietnamese for ${Object.keys(viWords).length} words, ${Object.keys(viExamples).length} examples`)

const index: Row[] = []
const seen ={ vocab: 0, grammar: 0, kanjiGroups: 0, guides: 0, practice: 0, passages: 0 }
for (const ch of CHAPTERS) {
  const lv = levelOf(ch)
  const kanjiCh = kanji[lv].find((k) => k.chapter === ch)
  const passageKeys = Object.keys(readingPassages).filter((k) => k.startsWith(`${ch}-`))
  const shard = {
    chapter: ch,
    level: lv,
    vocab: vocab[lv].filter((v) => v.chapter === ch).map((v): Row => ({ ...v, ref: refs.get(v.id) })),
    grammar: grammar[lv].filter((g) => g.chapter === ch).map((g): Row => ({ ...g, slug: grammarMap[g.id] ?? undefined })),
    kanji: kanjiCh?.groups ?? [],
    reading: {
      pages: readingChapterPages[ch] ?? null,
      passages: Object.fromEntries(passageKeys.map((k) => [k, readingPassages[k]])),
      contexts: Object.fromEntries(passageKeys.flatMap((k) => (readingContexts[k] ? [[k, readingContexts[k]]] : []))),
      guides: (readingGuides as Row[]).filter((g) => g.chapter === ch),
      practice: (practiceReadings as Row[]).filter((r) => r.chapter === ch),
      breakdowns: readdirSync(join(SRC, 'breakdowns')).includes(`${ch}.json`)
        ? json(`breakdowns/${ch}.json`)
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

// Chapterless (Minna-list) words were resolved into the lexicon above.
const extra = { N5: vocab.N5.filter((v) => v.chapter == null), N4: vocab.N4.filter((v) => v.chapter == null) }

writeJsonGz(join(OUT, 'index.json.gz'), {
  chapters: index,
  grammarCategories: { N5: json('n5/grammar-categories.json'), N4: json('n4/grammar-categories.json') },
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
assert(Object.keys(grammarIndex).length === grammar.N5.length + grammar.N4.length, `grammarIndex ${Object.keys(grammarIndex).length}`)
assert(seen.kanjiGroups === [...kanji.N5, ...kanji.N4].reduce((n, c) => n + c.groups.length, 0), 'kanji groups')
assert(seen.guides === readingGuides.length, `guides ${seen.guides}/${readingGuides.length}`)
assert(seen.practice === practiceReadings.length, `practice ${seen.practice}/${practiceReadings.length}`)
assert(seen.passages === Object.keys(readingPassages).length, 'passages')
const added = toriWords.N5.length + toriWords.N4.length
assert(audit.length - 1 === extra.N5.length + extra.N4.length, 'audit covers every chapterless word')
console.log(
  `pack-tori: lexicon joined ${refs.size - added}/${totalVocab} Kotodori words to mono ids · chapterless ${extra.N5.length + extra.N4.length}: ${added} added, ${extra.N5.length + extra.N4.length - added} dropped (see content/tori/extras-audit.tsv) · ${Object.keys(lexKanji).length} kanji · ${Object.keys(lexGrammar).length} grammar links`,
)
console.log(
  `pack-tori: 33 chapters · vocab ${totalVocab} (${extra.N5.length + extra.N4.length} unchaptered) · grammar ${seen.grammar} · kanji groups ${seen.kanjiGroups} · passages ${seen.passages} · guides ${seen.guides} · practice ${seen.practice} · ${examFiles} exam files`,
)
