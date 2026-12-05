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
import type { N4CramData, N4CramKanjiItem, N4CramKatakanaItem, N4CramWordSample } from '../src/lib/tori/types'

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

// KanjiDictVN + Unihan Hán Việt & Beyond Vietnamese meanings:
// - Core kanji (JLPT-listed or frequency-ranked, plus any kanji already in lexKanji from Kotodori)
//   go into lexicon.json.gz (Kotodori always wins via ??=).
// - Beyond kanji go into public/data/tori/vi/kanji-ext.json.gz, fetched on demand with Beyond shards.
interface KanjiRow {
  char: string
  meanings: string[]
  on: string[]
  kun: string[]
  strokes: number
  jlpt: number | null
  freq: number | null
}
const allKanji = JSON.parse(readFileSync(join(DATA, 'kanji', 'kanji.json'), 'utf8')) as Record<string, KanjiRow>
const kdvnFile = join(import.meta.dirname, '..', 'content', 'tori', 'hanviet-kanjidictvn.json')
const kdvn: Record<string, { hv?: string; vi?: string }> = existsSync(kdvnFile)
  ? JSON.parse(readFileSync(kdvnFile, 'utf8'))
  : {}
const kanjiExtVi: Record<string, { hv?: string; vi?: string }> = {}
for (const [c, entry] of Object.entries(kdvn)) {
  const k = allKanji[c]
  if (!k) continue
  const isCore = k.jlpt !== null || k.freq !== null || Boolean(lexKanji[c])
  if (isCore) {
    const e = (lexKanji[c] ??= {})
    if (entry.hv) e.hv ??= entry.hv
    if (entry.vi) e.vi ??= entry.vi
  } else {
    kanjiExtVi[c] = entry
  }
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
const viKanji = viContent<string>('kanji.json')
writeJsonGz(join(OUT, 'vi', 'kanji.json.gz'), viKanji)
writeJsonGz(join(OUT, 'vi', 'kanji-ext.json.gz'), kanjiExtVi)
const viGrammarAll: Record<string, { examples?: string[] }> = {}
for (const level of [5, 4, 3, 2, 1]) {
  const g = viContent<{ examples?: string[] }>(`grammar-n${level}.json`)
  Object.assign(viGrammarAll, g)
  writeJsonGz(join(OUT, 'vi', `grammar-n${level}.json.gz`), g)
}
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
console.log(`pack-tori: Vietnamese for ${Object.keys(viWords).length} words, ${Object.keys(viExamples).length} examples, ${Object.keys(kanjiExtVi).length} beyond kanji`)

// ---- 1-Day JLPT N4 Cram Sheet (public/data/tori/n4-cram.json.gz) ----
interface CramSent {
  tier: number
  ja: string
  f: string
  en: string
  vi: string
}
const cramWordsByChar = new Map<
  string,
  { level: number; common: boolean; sample: N4CramWordSample; sents: CramSent[] }[]
>()
const allCramSents: CramSent[] = []
const seenCramJa = new Set<string>()
const pushCramSent = (tier: number, ja: string | undefined, f: string | undefined, en: string | undefined, vi: string | undefined): CramSent | null => {
  if (!ja || !f || !en || !vi || ja.length > 36) return null
  const s: CramSent = { tier, ja, f, en, vi }
  if (!seenCramJa.has(ja)) {
    seenCramJa.add(ja)
    allCramSents.push(s)
  }
  return s
}

const wordSentTier: Record<number, number> = { 4: 1, 5: 3, 3: 5, 2: 7, 1: 8 }
for (const level of [4, 5, 3, 2, 1] as const) {
  for (const kind of ['verbs', 'vocab'] as const) {
    const isVerb = kind === 'verbs'
    const rows = JSON.parse(readFileSync(join(DATA, kind, `n${level}.json`), 'utf8')) as Row[]
    for (const w of rows) {
      const wSents: CramSent[] = []
      const rawExamples: Row[] = [
        ...(w.examples ?? []),
        ...(w.senses ?? []).flatMap((s: Row) => s.examples ?? []),
        ...(examples.get(w.id)?.values() ?? []),
      ]
      for (const ex of rawExamples) {
        const s = pushCramSent(wordSentTier[level], ex.ja, ex.f, ex.en, ex.vi ?? viExamples[ex.ja])
        if (s && (level === 4 || level === 5)) wSents.push({ ...s, tier: level === 4 ? 0 : 2 })
      }
      if (level !== 4 && level !== 5 && level !== 3) continue
      const courseVi = isVerb && (w.kana as string).endsWith('する') && w.kana !== 'する' ? undefined : lexWords[w.id]?.vi
      const wordVi = courseVi ?? viWords[`${kind}:${w.id}`]?.[0]
      const sample: N4CramWordSample = {
        id: w.id,
        isVerb,
        kanji: w.kanji,
        kana: w.kana,
        furigana: w.furigana,
        en: (w.gloss as string[]).slice(0, 2).join('; '),
        ...(wordVi ? { vi: wordVi } : {}),
      }
      for (const ch of (w.kanjiChars ?? []) as string[]) {
        let list = cramWordsByChar.get(ch)
        if (!list) cramWordsByChar.set(ch, (list = []))
        list.push({ level, common: Boolean(w.common), sample, sents: wSents })
      }
    }
  }
}

const gramSentTier: Record<number, number> = { 4: 4, 5: 4, 3: 6, 2: 7, 1: 8 }
for (const level of [4, 5, 3, 2, 1] as const) {
  const rows = JSON.parse(readFileSync(join(DATA, 'grammar', `n${level}.json`), 'utf8')) as Row[]
  for (const g of rows) {
    const gv = viGrammarAll[g.slug]
    ;(g.examples as Row[] ?? []).forEach((ex, i) => {
      pushCramSent(gramSentTier[level], ex.ja, ex.f, ex.en, ex.vi ?? gv?.examples?.[i])
    })
  }
}

const wordLevelRank = (lv: number) => (lv === 4 ? 0 : lv === 5 ? 1 : 2)
const n4KanjiSorted = Object.values(allKanji)
  .filter((k) => k.jlpt === 4)
  .sort(
    (a, b) =>
      (lexKanji[a.char]?.ch ?? 99) - (lexKanji[b.char]?.ch ?? 99) ||
      (a.freq ?? 9999) - (b.freq ?? 9999) ||
      a.char.localeCompare(b.char),
  )

const usedCramJa = new Set<string>()
const n4CramItems: N4CramKanjiItem[] = n4KanjiSorted.map((k) => {
  const lexEntry = lexKanji[k.char]
  const hv = lexEntry?.hv ?? ''
  const en = k.meanings.slice(0, 4).join(', ')
  const vi = lexEntry?.vi ?? viKanji[k.char] ?? en
  const rawWords = [...(cramWordsByChar.get(k.char) ?? [])].sort(
    (a, b) =>
      wordLevelRank(a.level) - wordLevelRank(b.level) ||
      Number(b.common) - Number(a.common) ||
      Number(Boolean(b.sample.vi)) - Number(Boolean(a.sample.vi)) ||
      a.sample.kanji.length - b.sample.kanji.length ||
      a.sample.kana.localeCompare(b.sample.kana, 'ja'),
  )
  const words: N4CramWordSample[] = []
  const seenWordKeys = new Set<string>()
  const seenWordIds = new Set<string>()
  for (const rw of rawWords) {
    const key = `${rw.sample.kanji}|${rw.sample.kana}`
    if (seenWordKeys.has(key) || seenWordIds.has(rw.sample.id)) continue
    seenWordKeys.add(key)
    seenWordIds.add(rw.sample.id)
    words.push(rw.sample)
    if (words.length >= 3) break
  }

  // Prefer short verified bilingual furigana sentences attached to this kanji's N4/N5 words,
  // then N4/N5/grammar/N3/N2/N1 sentences containing the kanji; prefer unused sentences for variety.
  const candMap = new Map<string, CramSent>()
  for (const rw of rawWords) {
    for (const s of rw.sents) {
      if (!s.ja.includes(k.char)) continue
      const prev = candMap.get(s.ja)
      if (!prev || s.tier < prev.tier) candMap.set(s.ja, s)
    }
  }
  for (const s of allCramSents) {
    if (!s.ja.includes(k.char)) continue
    const prev = candMap.get(s.ja)
    if (!prev || s.tier < prev.tier) candMap.set(s.ja, s)
  }
  const cands = [...candMap.values()].sort(
    (a, b) =>
      a.tier - b.tier ||
      Number(usedCramJa.has(a.ja)) - Number(usedCramJa.has(b.ja)) ||
      Math.abs(a.ja.length - 16) - Math.abs(b.ja.length - 16) ||
      a.ja.length - b.ja.length,
  )
  const best = cands[0]
  if (best) usedCramJa.add(best.ja)
  return {
    char: k.char,
    hv,
    en,
    vi,
    on: k.on,
    kun: k.kun,
    strokes: k.strokes,
    ...(lexEntry?.ch !== undefined ? { ch: lexEntry.ch } : {}),
    words,
    ...(best ? { sample: { ja: best.ja, f: best.f, en: best.en, vi: best.vi } } : {}),
  }
})
// ---- N4 Katakana loanwords with recognizable English/foreign source words ----
const KATA_ORIGIN: Record<string, { origin: string; lang?: string }> = {
  'ＦＡＸ': { origin: 'fax (facsimile)' },
  'アイデア': { origin: 'idea' },
  'アイドル': { origin: 'idol' },
  'アクセサリー': { origin: 'accessory' },
  'アジア': { origin: 'Asia' },
  'アドバイス': { origin: 'advice' },
  'アナウンサー': { origin: 'announcer' },
  'アフリカ': { origin: 'Africa' },
  'アメリカ': { origin: 'America' },
  'アラーム': { origin: 'alarm' },
  'アルコール': { origin: 'alcohol' },
  'アルバイト': { origin: 'Arbeit (work)', lang: 'DE' },
  'イギリス': { origin: 'Inglês (England/UK)', lang: 'PT' },
  'イタリア': { origin: 'Italia (Italy)', lang: 'IT' },
  'インスタントラーメン': { origin: 'instant ramen' },
  'インフルエンザ': { origin: 'influenza (flu)' },
  'エアコン': { origin: 'air conditioner', lang: 'Wasei' },
  'エスカレーター': { origin: 'escalator' },
  'エレベーター': { origin: 'elevator' },
  'エンジン': { origin: 'engine' },
  'オートバイ': { origin: 'auto-bi(cycle)', lang: 'Wasei' },
  'オーバー': { origin: 'overcoat / over', lang: 'Wasei' },
  'オリンピック': { origin: 'Olympics' },
  'カーテン': { origin: 'curtain' },
  'ガイド': { origin: 'guide' },
  'ガイドブック': { origin: 'guidebook' },
  'ガス': { origin: 'gas' },
  'ガスサービスセンター': { origin: 'gas service center' },
  'ガスレンジ': { origin: 'gas range (stove)' },
  'ガソリン': { origin: 'gasoline' },
  'ガソリンスタンド': { origin: 'gasoline stand (gas station)', lang: 'Wasei' },
  'カット': { origin: 'cut' },
  'ガム': { origin: '(chewing) gum' },
  'ガラス': { origin: 'glas (glass)', lang: 'NL' },
  'カレンダー': { origin: 'calendar' },
  'キー': { origin: 'key' },
  'キャンセル': { origin: 'cancel' },
  'キャンプ': { origin: 'camp / camping' },
  'クリーニング': { origin: '(dry) cleaning' },
  'ケーキ': { origin: 'cake' },
  'コース': { origin: 'course' },
  'コート': { origin: 'coat' },
  'コーヒーカップ': { origin: 'coffee cup' },
  'ゴール': { origin: 'goal' },
  'ココナッツオイル': { origin: 'coconut oil' },
  'ゴム': { origin: 'gom (rubber)', lang: 'NL' },
  'コンクリート': { origin: 'concrete' },
  'コンサート': { origin: 'concert' },
  'コンセント': { origin: 'concentric plug (outlet)', lang: 'Wasei' },
  'コンテスト': { origin: 'contest' },
  'コンピュータ': { origin: 'computer' },
  'サービス': { origin: 'service (often: freebie)' },
  'サウジアラビア': { origin: 'Saudi Arabia' },
  'サラダ': { origin: 'salad' },
  'サングラス': { origin: 'sunglasses' },
  'サンダル': { origin: 'sandal' },
  'サンドイッチ': { origin: 'sandwich' },
  'シャーペン': { origin: 'sharp pencil (mechanical pencil)', lang: 'Wasei' },
  'ジャム': { origin: 'jam' },
  'シャンプー': { origin: 'shampoo' },
  'ショート': { origin: 'short' },
  'ジョギング': { origin: 'jogging' },
  'シングル': { origin: 'single (room)' },
  'スーツ': { origin: 'suit' },
  'スーツケース': { origin: 'suitcase' },
  'スーパー': { origin: 'supermarket', lang: 'Wasei' },
  'スクリーン': { origin: 'screen' },
  'スタート': { origin: 'start' },
  'ステーキ': { origin: 'steak' },
  'ステレオ': { origin: 'stereo' },
  'ストーブ': { origin: 'stove (space heater)' },
  'ストレス': { origin: 'stress' },
  'スパゲッティ': { origin: 'spaghetti', lang: 'IT' },
  'スピーチ': { origin: 'speech' },
  'スポーツクラブ': { origin: 'sports club' },
  'セーター': { origin: 'sweater' },
  'セール': { origin: 'sale' },
  'セロテープ': { origin: 'Sellotape (clear tape)', lang: 'Wasei' },
  'ソース': { origin: 'sauce' },
  'ソフト': { origin: 'soft / software', lang: 'Wasei' },
  'タイプ': { origin: 'type' },
  'タイマー': { origin: 'timer' },
  'タオル': { origin: 'towel' },
  'チーム': { origin: 'team' },
  'チェック': { origin: 'check' },
  'チャット': { origin: 'chat' },
  'チャレンジ': { origin: 'challenge' },
  'チラシ': { origin: 'chirashi (散らし, flyer)', lang: 'JP' },
  'ツイン': { origin: 'twin (room)' },
  'ティッシュ': { origin: 'tissue' },
  'データ': { origin: 'data' },
  'デート': { origin: 'date' },
  'テーマ': { origin: 'Thema (theme)', lang: 'DE' },
  'テキスト': { origin: 'text / textbook' },
  'テニス': { origin: 'tennis' },
  'ドイツ': { origin: 'Duits (Germany)', lang: 'NL' },
  'ドライバー': { origin: '(screw)driver', lang: 'Wasei' },
  'トラック': { origin: 'truck' },
  'ドラッグストア': { origin: 'drugstore' },
  'ニックネーム': { origin: 'nickname' },
  'ネクタイ': { origin: 'necktie' },
  'ネックレス': { origin: 'necklace' },
  'パーティールーム': { origin: 'party room' },
  'パート': { origin: 'part-time (job)', lang: 'Wasei' },
  'バイオリン': { origin: 'violin' },
  'ハイキング': { origin: 'hiking' },
  'パスタ': { origin: 'pasta', lang: 'IT' },
  'パズル': { origin: 'puzzle' },
  'パソコン': { origin: 'personal computer', lang: 'Wasei' },
  'パトカー': { origin: 'patrol car (police car)', lang: 'Wasei' },
  'パパ': { origin: 'papa (dad)' },
  'バレエ': { origin: 'ballet', lang: 'FR' },
  'バンジージャンプ': { origin: 'bungee jump' },
  'ハンドバッグ': { origin: 'handbag' },
  'ハンバーガー': { origin: 'hamburger' },
  'ハンバーグ': { origin: 'Hamburg steak', lang: 'DE' },
  'パンフレット': { origin: 'pamphlet' },
  'ピアス': { origin: 'pierced (earrings)', lang: 'Wasei' },
  'ピアノ': { origin: 'piano', lang: 'IT' },
  'ヒール': { origin: '(high) heel' },
  'ビジネス': { origin: 'business' },
  'ヒト': { origin: 'hito (人, human)', lang: 'JP' },
  'ビル': { origin: 'building', lang: 'Wasei' },
  'ピンク': { origin: 'pink' },
  'ファイル': { origin: 'file' },
  'フォーク': { origin: 'fork' },
  'プラスチック': { origin: 'plastic' },
  'フリーマーケット': { origin: 'flea market' },
  'プレゼント': { origin: 'present' },
  'フロント': { origin: 'front (desk)', lang: 'Wasei' },
  'ペット': { origin: 'pet' },
  'ペットボトル': { origin: 'PET bottle (plastic bottle)', lang: 'Wasei' },
  'ベル': { origin: 'bell' },
  'ヘルメット': { origin: 'helmet' },
  'ボーナス': { origin: 'bonus' },
  'ボール': { origin: 'ball' },
  'ポケット': { origin: 'pocket' },
  'ポスター': { origin: 'poster' },
  'ボタン': { origin: 'botão (button)', lang: 'PT' },
  'ボランティア': { origin: 'volunteer' },
  'ポルトガル': { origin: 'Portugal', lang: 'PT' },
  'マーク': { origin: 'mark' },
  'マウス': { origin: 'mouse' },
  'マッサージ': { origin: 'massage' },
  'マラソン': { origin: 'marathon' },
  'マンション': { origin: 'mansion (apartment/condo)', lang: 'Wasei' },
  'ミーティング': { origin: 'meeting' },
  'ミキサー': { origin: 'mixer (blender)', lang: 'Wasei' },
  'ミュージカル': { origin: 'musical' },
  'メイド': { origin: 'maid' },
  'メーカー': { origin: 'maker (manufacturer)' },
  'メールアドレス': { origin: 'mail address (email)', lang: 'Wasei' },
  'メニュー': { origin: 'menu', lang: 'FR' },
  'メロン': { origin: 'melon' },
  'ヨーロッパ': { origin: 'Europa (Europe)', lang: 'PT' },
  'ラッキー': { origin: 'lucky' },
  'ラッキーアイテム': { origin: 'lucky item', lang: 'Wasei' },
  'ラッシュ': { origin: 'rush (hour)', lang: 'Wasei' },
  'ラッピング': { origin: 'wrapping' },
  'ラベル': { origin: 'label' },
  'リサイクル': { origin: 'recycle' },
  'リュック': { origin: 'Rucksack (backpack)', lang: 'DE' },
  'リンス': { origin: 'rinse (hair conditioner)', lang: 'Wasei' },
  'ルール': { origin: 'rule' },
  'レジ': { origin: '(cash) register', lang: 'Wasei' },
  'レバー': { origin: 'lever' },
  'レポーター': { origin: 'reporter' },
  'レポート': { origin: 'report' },
  'ローン': { origin: 'loan' },
  'ロシア': { origin: 'Rossiya (Russia)' },
  'ワープロ': { origin: 'word processor', lang: 'Wasei' },
  'ワールドカップ': { origin: 'World Cup' },
}
const SKIP_PROPER_KATA = new Set([
  'JL', 'ピカソ', 'ベートーベン', 'ショパン', 'ミュンヘン', 'チェンマイ', 'バリ', 'マンガミュージアム',
])
const cleanKataSurface = (s: string) => s.replace(/[（(][^）)]*[）)]/g, '').trim()
const isPureKatakana = (s: string) => {
  const c = cleanKataSurface(s)
  return c.length > 0 && /^[\u30A0-\u30FFー・Ａ-Ｚａ-ｚA-Za-z\s]+$/.test(c) && /[\u30A1-\u30FA]/.test(c)
}

const n4KatakanaMap = new Map<string, N4CramKatakanaItem>()
const vocabN4Raw = JSON.parse(readFileSync(join(DATA, 'vocab', 'n4.json'), 'utf8')) as Row[]
for (const w of [...vocabN4Raw, ...toriWords.N4]) {
  if (!isPureKatakana(w.kanji) && !isPureKatakana(w.kana)) continue
  const kata = cleanKataSurface(w.kanji)
  if (SKIP_PROPER_KATA.has(kata) || n4KatakanaMap.has(kata)) continue
  const en = (w.gloss as string[]).slice(0, 2).join('; ')
  const vi = lexWords[w.id]?.vi ?? w.vi ?? viWords[`vocab:${w.id}`]?.[0] ?? en
  const meta = KATA_ORIGIN[kata] ?? { origin: (w.gloss as string[])[0] ?? en }
  const ch = lexWords[w.id]?.ch
  n4KatakanaMap.set(kata, {
    id: w.id,
    kata,
    origin: meta.origin,
    ...(meta.lang ? { lang: meta.lang } : {}),
    en,
    vi,
    ...(ch !== undefined ? { ch } : {}),
  })
}
for (const v of vocab.N4) {
  if (!isPureKatakana(v.kanji) && !isPureKatakana(v.kana)) continue
  const kata = cleanKataSurface(v.kanji)
  if (SKIP_PROPER_KATA.has(kata) || n4KatakanaMap.has(kata)) continue
  const ref = refs.get(v.id)
  const en = v.meanings.en || v.meanings.vi
  const vi = v.meanings.vi || en
  const meta = KATA_ORIGIN[kata] ?? { origin: en.split(/[;,]/)[0].trim() }
  n4KatakanaMap.set(kata, {
    ...(ref?.kind === 'vocab' ? { id: ref.id } : {}),
    kata,
    origin: meta.origin,
    ...(meta.lang ? { lang: meta.lang } : {}),
    en,
    vi,
    ...(v.chapter != null ? { ch: v.chapter } : {}),
  })
}
const n4KatakanaItems = [...n4KatakanaMap.values()].sort(
  (a, b) =>
    Number(Boolean(b.lang)) - Number(Boolean(a.lang)) ||
    a.kata.localeCompare(b.kata, 'ja'),
)

const n4Cram: N4CramData = { kanji: n4CramItems, katakana: n4KatakanaItems }
writeJsonGz(join(OUT, 'n4-cram.json.gz'), n4Cram)
console.log(
  `pack-tori: n4-cram ${n4CramItems.length} kanji · ${n4CramItems.filter((k) => k.hv).length} hv · ${n4CramItems.filter((k) => k.sample).length} samples (${usedCramJa.size} unique) · ${n4KatakanaItems.length} katakana loanwords`,
)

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
assert(n4CramItems.length === 166, `n4-cram kanji ${n4CramItems.length} ≠ 166`)
assert(n4CramItems.every((k) => Boolean(k.hv)), 'n4-cram missing hv')
assert(n4CramItems.every((k) => Boolean(k.sample)), 'n4-cram missing sample')
assert(n4CramItems.every((k) => k.words.length > 0), 'n4-cram missing words')
console.log(
  `pack-tori: lexicon joined ${refs.size - added}/${totalVocab} Kotodori words to mono ids · chapterless ${extra.N5.length + extra.N4.length}: ${added} added, ${extra.N5.length + extra.N4.length - added} dropped (see content/tori/extras-audit.tsv) · ${Object.keys(lexKanji).length} kanji · ${Object.keys(lexGrammar).length} grammar links`,
)
console.log(
  `pack-tori: 33 chapters · vocab ${totalVocab} (${extra.N5.length + extra.N4.length} unchaptered) · grammar ${seen.grammar} · kanji groups ${seen.kanjiGroups} · passages ${seen.passages} · guides ${seen.guides} · practice ${seen.practice} · ${examFiles} exam files`,
)
