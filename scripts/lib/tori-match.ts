/**
 * Joins Kotodori words onto mono's lexicon (JLPT tier + Beyond tier) so both
 * apps share one word id. A join needs written form AND reading to agree —
 * kanji-only joins mis-pair homographs (方 かた/ほう, 上手 じょうず/うわて) — and,
 * since many words share both (コップ cup / cop, うそ lie / bullfinch), the
 * English meanings decide. When unsure, don't join: a wrong join puts another
 * word's Vietnamese on a dictionary page.
 */
export interface LexRow {
  id: string
  kind: 'verbs' | 'vocab'
  kanji: string
  kana: string
  /** 1–5 = JLPT tier, 0 = Beyond */
  level: number
  /** English senses, `;`-separated, first sense first */
  gloss?: string
}

/**
 * Kotodori notation → plain dictionary candidates:
 * ［optional］ parts (with and without), （alternate） dropped, leading ～ and
 * trailing 。 stripped. Returns [] for 、-lists (これ、それ、あれ are phrases).
 */
export function surfaceVariants(s: string): string[] {
  const base = s.replace(/（[^）]*）/g, '').replace(/\([^)]*\)/g, '').replace(/^[～〜~]+/, '').replace(/[。！？!?]+$/, '').trim()
  if (!base || /[、,]/.test(base)) return []
  const out = new Set<string>()
  out.add(base.replace(/［[^］]*］/g, '').trim())
  out.add(base.replace(/[［］]/g, '').trim())
  out.delete('')
  return [...out]
}

const I_ROW = 'いきぎしじちにひびぴみり'
const U_ROW = 'うくぐすずつぬふぶぷむる'

/**
 * Dictionary-form candidates of a ます form. Deliberately not the full
 * de-conjugator: that also undoes potentials, which turned 焼ける into 焼く.
 */
function fromMasu(s: string): string[] {
  if (!s.endsWith('ます') || s.length < 3) return []
  const stem = s.slice(0, -2)
  const i = I_ROW.indexOf(stem.at(-1)!)
  return [
    `${stem}る`,
    ...(i >= 0 ? [stem.slice(0, -1) + U_ROW[i]] : []),
    ...(stem.endsWith('し') ? [`${stem.slice(0, -1)}する`] : []),
    // irregulars: 来る, and いらっしゃる / おっしゃる / なさる whose stem ends い
    ...(stem.endsWith('き') ? [`${stem.slice(0, -1)}くる`] : []),
    ...(stem.endsWith('来') ? [`${stem}る`] : []),
    ...(stem.endsWith('い') ? [`${stem.slice(0, -1)}る`] : []),
  ]
}

// runs that need a reading: kanji and digits (kana, punctuation and latin are written as read)
const NEEDS_RUBY = /([々〆ヶ㐀-䶿一-鿿0-9０-９]+)/
const toHira = (s: string) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))

/**
 * Furigana for a word without a dictionary alignment: the plain parts of the
 * written form anchor the reading, so each kanji run gets only its own ruby
 * (信号を右へ → 信号[しんごう]を右[みぎ]へ). If the reading doesn't follow the
 * written form (brackets differ, etc.) only the shared ends stay bare.
 * shortcut: one span per kanji run, so 新大阪 gets a single reading — fine for N5/N4.
 */
export function alignFurigana(kanji: string, kana: string): { t: string; r?: string }[] {
  if (kanji === kana) return [{ t: kana }]
  // two spellings sharing one reading (探します、捜します): align each against it
  const alts = kanji.split('、')
  if (alts.length > 1 && !kana.includes('、') && alts.every((s) => s.at(-1) === kana.at(-1)))
    return alts.flatMap((s, i) => [...(i ? [{ t: '、' }] : []), ...alignFurigana(s, kana)])
  // split with a capture group: odd indexes are the runs that need ruby
  const parts = kanji.split(NEEDS_RUBY)
  const pattern = parts.map((p, i) => (i % 2 ? '(.+?)' : `(${toHira(p).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`))
  const m = toHira(kana).match(new RegExp(`^${pattern.join('')}$`))
  if (m) {
    let at = 0
    return parts.flatMap((t, i) => {
      const reading = kana.slice(at, (at += m[i + 1].length))
      if (!t) return []
      return [i % 2 && reading !== t ? { t, r: reading } : { t }]
    })
  }
  let a = 0
  while (a < kanji.length && a < kana.length && kanji[a] === kana[a]) a++
  let z = 0
  while (z < kanji.length - a && z < kana.length - a && kanji[kanji.length - 1 - z] === kana[kana.length - 1 - z]) z++
  const mid = kanji.slice(a, kanji.length - z)
  const midKana = kana.slice(a, kana.length - z)
  if (!mid || !midKana) return [{ t: kanji }]
  return [
    ...(a ? [{ t: kanji.slice(0, a) }] : []),
    { t: mid, r: midKana },
    ...(z ? [{ t: kanji.slice(kanji.length - z) }] : []),
  ]
}

const HAS_KANJI = /[々㐀-䶿一-鿿]/
const STOP = new Set('to a an the be is of in on at or for with one ones someone something sb sth etc used as it not'.split(' '))
/** Content words of an English gloss, accents and abbreviation dots removed, cut to four letters. */
function stems(s: string): string[] {
  const plain = s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\b([a-z])\./g, '$1')
  return (plain.match(/[a-z]+/g) ?? []).filter((w) => !STOP.has(w)).map((w) => w.slice(0, 4))
}
/** jog / jogging agree; cup / cop don't. */
const alike = (a: string, b: string) => a === b || (Math.min(a.length, b.length) >= 3 && (a.startsWith(b) || b.startsWith(a)))

/** A whole sense without its leading to/a/the: “to give” but not “to give (an example)”. */
const sense = (s: string) => s.trim().toLowerCase().replace(/^(to|a|an|the) /, '')

/** 0 = no shared meaning; more for a whole sense in common, the first sense agreeing, more of ours covered. */
export function glossScore(ours: string, theirs: string): number {
  const mine = stems(ours)
  const shares = (t: string) => stems(t).some((w) => mine.some((m) => alike(m, w)))
  const first = theirs.split(';').findIndex(shares)
  if (first < 0) return 0
  const all = stems(theirs)
  const ourSenses = new Set(ours.split(/[,;]/).map(sense))
  const whole = theirs.split(';').some((t) => ourSenses.has(sense(t))) ? 2 : 0
  return 1 + whole + (first === 0 ? 1 : 0) + mine.filter((m) => all.some((w) => alike(m, w))).length / mine.length
}

export interface LexIndex {
  byPair: Map<string, LexRow[]>
  byKana: Map<string, LexRow[]>
}

/**
 * A sentence with its full reading → mono's `｜漢[かん]` markup. Returns undefined
 * unless every ruby lands on kanji or digits only: no furigana beats wrong furigana.
 */
export function sentenceFurigana(ja: string, kana: string): string | undefined {
  // cheap reject first: the literal parts must appear in order, or the regex backtracks for ages
  let at = 0
  const reading = toHira(kana)
  for (const literal of ja.split(NEEDS_RUBY).filter((p, i) => p && !(i % 2))) {
    const found = reading.indexOf(toHira(literal), at)
    if (found < 0) return undefined
    at = found + literal.length
  }
  const segments = alignFurigana(ja, kana)
  const rubyOnly = new RegExp(`^${NEEDS_RUBY.source}$`)
  if (!segments.some((s) => s.r) || segments.some((s) => s.r && !rubyOnly.test(s.t))) return undefined
  return segments.map((s) => (s.r ? `｜${s.t}[${s.r}]` : s.t)).join('')
}

export function buildIndex(rows: LexRow[]): LexIndex {
  const idx: LexIndex = { byPair: new Map(), byKana: new Map() }
  const push = (m: Map<string, LexRow[]>, key: string, r: LexRow) => {
    const list = m.get(key)
    if (list) list.push(r)
    else m.set(key, [r])
  }
  for (const r of rows) {
    push(idx.byPair, `${r.kanji}|${r.kana}`, r)
    push(idx.byKana, r.kana, r)
  }
  return idx
}

export function matchWord(
  idx: LexIndex,
  kanji: string,
  kana: string,
  hint: { en?: string } = {},
): LexRow | null {
  const written = { k: surfaceVariants(kanji), r: surfaceVariants(kana) }
  const converted = { k: written.k.flatMap(fromMasu), r: written.r.flatMap(fromMasu) }
  // row → whether its written form is the one we have; the forms as written go first
  const found = new Map<LexRow, boolean>()
  for (const { k, r } of [written, converted]) {
    for (const a of k) for (const b of r) for (const row of idx.byPair.get(`${a}|${b}`) ?? []) found.set(row, true)
    // written in kana here, possibly in kanji there (うそ → 嘘)
    if (!HAS_KANJI.test(kanji))
      for (const b of r) for (const row of idx.byKana.get(b) ?? []) if (!found.has(row)) found.set(row, false)
    if ([...found.keys()].some((row) => !hint.en || glossScore(hint.en, row.gloss ?? '') > 0)) break
  }
  // easiest JLPT level wins a tie; Beyond (0) only fills gaps
  const rank = (r: LexRow) => (r.level === 0 ? -1 : r.level)
  const ranked = [...found]
    .map(([row, exact]) => ({ row, exact, score: hint.en ? glossScore(hint.en, row.gloss ?? '') : 0 }))
    .sort((a, b) => b.score - a.score || Number(b.exact) - Number(a.exact) || rank(b.row) - rank(a.row))
  const best = ranked[0]
  if (!best) return null
  if (!hint.en) return best.exact ? best.row : null
  if (best.score > 0) return best.row
  // no shared English: trust only a kanji spelling + reading that names one entry
  const exact = ranked.filter((c) => c.exact)
  return exact.length === 1 && HAS_KANJI.test(exact[0].row.kanji) ? exact[0].row : null
}
