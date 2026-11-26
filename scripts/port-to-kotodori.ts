/**
 * Copies the reviewed vocabulary fixes back into a Kotodori checkout.
 *
 *   bun scripts/port-to-kotodori.ts ../kotodori           # report only
 *   bun scripts/port-to-kotodori.ts ../kotodori --write   # edit the two files
 *
 * Touches only src/data/n{5,4}/vocabulary.json and never commits: check
 * `git diff` there first. Safe to run twice (applied fixes are skipped).
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { applyCorrections, parseCorrections } from './lib/tori-corrections'

const [target, flag] = process.argv.slice(2)
if (!target) throw new Error('usage: bun scripts/port-to-kotodori.ts <kotodori-dir> [--write]')
const fixes = parseCorrections(readFileSync(join(import.meta.dirname, '..', 'content', 'tori', 'vocab-corrections.tsv'), 'utf8'))
const files = (['n5', 'n4'] as const).map((level) => {
  const path = join(target, 'src', 'data', level, 'vocabulary.json')
  const raw = readFileSync(path, 'utf8')
  return { path, raw, rows: JSON.parse(raw) as Record<string, unknown>[] }
})
applyCorrections(files.flatMap((f) => f.rows), fixes)
for (const { path, raw, rows } of files) {
  let out = JSON.stringify(rows, null, 2) + (raw.endsWith('\n') ? '\n' : '')
  if (raw.includes('\r\n')) out = out.replace(/\n/g, '\r\n')
  const before = raw.split('\n')
  const changed = out.split('\n').filter((line, i) => line !== before[i]).length
  console.log(`${path}: ${changed} lines would change`)
  if (flag === '--write') writeFileSync(path, out)
}
console.log(flag === '--write' ? 'written' : 'report only — add --write to apply')
