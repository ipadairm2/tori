/**
 * Review fixes for the copied Kotodori vocabulary (content/tori/vocab-corrections.tsv).
 * They are applied while packing, so content/kotodori/data stays a verbatim copy
 * and a re-sync cannot wipe them. A source that already reads `to` (ported back
 * to Kotodori) is left as is; one that reads neither `from` nor `to` is stale and
 * fails the build: re-check it, then update or delete the row.
 */
export interface Correction {
  id: string
  /** kanji | kana | pos | verbGroup | adjType | meanings.vi | meanings.en | examples.N.(ja|kana|vi|en) */
  field: string
  from: string
  /** empty = null, for verbGroup / adjType */
  to: string
}

type Row = Record<string, any>

export function parseCorrections(tsv: string): Correction[] {
  return tsv
    .split(/\r?\n/)
    .slice(1)
    .filter(Boolean)
    .map((line) => {
      const [id, field, from, to] = line.split('\t')
      return { id, field, from, to }
    })
}

function slot(row: Row, field: string): [Row, string] {
  const path = field.split('.')
  const key = path.pop()!
  const owner = path.reduce<Row | undefined>((o, k) => o?.[k], row)
  if (!owner) throw new Error(`correction: ${row.id} has no ${field}`)
  return [owner, key]
}

export function applyCorrections(rows: Row[], fixes: Correction[]): void {
  const byId = new Map(rows.map((r) => [r.id as string, r]))
  // check every `from` against the untouched source before changing anything
  const targets = fixes.map((fix) => {
    const row = byId.get(fix.id)
    if (!row) throw new Error(`correction: unknown word ${fix.id}`)
    const [owner, key] = slot(row, fix.field)
    const current = String(owner[key] ?? '')
    if (current !== fix.from && current !== fix.to)
      throw new Error(`stale correction ${fix.id} ${fix.field}: source is “${current}”, expected “${fix.from}”`)
    return { row, owner, key, fix }
  })
  for (const { owner, key, fix } of targets) {
    if (key === 'verbGroup') owner[key] = fix.to ? Number(fix.to) : null
    else if (key === 'adjType') owner[key] = fix.to || null
    else owner[key] = fix.to
  }
  // a new part of speech decides verbGroup / adjType, so the three never disagree
  for (const { row, key, fix } of targets) {
    if (key !== 'pos') continue
    const group = /^verb-group([123])$/.exec(fix.to)
    row.verbGroup = group ? Number(group[1]) : null
    row.adjType = fix.to === 'adj-i' ? 'i' : fix.to === 'adj-na' ? 'na' : null
  }
}
