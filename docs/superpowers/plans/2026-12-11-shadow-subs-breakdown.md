# Shadow Translation Line + Verb Breakdown Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Saved per-language translation line under every shadow cue (plus Translate All), and a labelled, grammar-linked breakdown of merged verb chains in the word dialog.

**Architecture:** Translations live on `Cue` as `en` / `vi` and are written into the session the page already saves. A batched `translateLines` reuses the gtx/MyMemory chain. The parser's `verbSegment` keeps the kuromoji tokens of a verb chain as `ParsedWord.parts`, labelled from an `ENDINGS` table; `WordSummary` renders them.

**Tech Stack:** React 19 + TanStack Router, Vitest, bun, kuromoji (existing).

**Spec:** `docs/superpowers/specs/2026-12-11-shadow-subs-breakdown-design.md`

## Global Constraints

- `bun` only. Gate: `bun run test`, `bun run lint`, `bun run build` green.
- Every interface string is `L('en', 'vi')`. Monochrome UI (decision 79).
- No new dependencies. No network calls except translations the user starts.
- Not wanted: word saving, Anki export, UniDic, GPU ASR, adjective chains, sentence-level grammar.
- Docs in the same change: new entry 93 in `docs/decisions-and-caveats.md`.

## Review Focus

1. Cue text containing `\n` (YouTube captions often do) must not shift the batch's line split: newlines inside a line become spaces before joining — test in Task 1.
2. gtx answers a batch with a different number of lines → that batch falls back to per-line translation, never misaligns — test in Task 1.
3. A single line longer than the batch limit gets its own batch, not dropped — test in Task 1.
4. Translate All when some lines already have a translation in this language only sends the missing ones and never overwrites uploaded Vietnamese subtitles — test in Task 2 (`missingTranslations`).
5. Sessions saved before this change re-analyze once so the breakdown appears; sessions saved after do not re-analyze on every open — Task 4 step.

---

### Task 1: `translateLines` (batched translation)

**Files:**
- Modify: `src/lib/data/translate.ts`
- Test: `src/lib/data/translate.test.ts`

**Interfaces:**
- Produces: `export function batchLines(lines: string[], maxChars: number): number[][]` (indices per batch, in order) and `export async function translateLines(lines: string[], onBatch: (indices: number[], texts: string[]) => void): Promise<void>` — translates ja → `getGloss()`; rejects when a batch fails both providers (earlier batches already delivered).

- [ ] **Step 1: Write failing tests** in `translate.test.ts`:
  - `batchLines(['aa','bb','cc'], 5)` → `[[0,1],[2]]` (joined length counts the `\n`: `aa\nbb` = 5).
  - `batchLines(['x'.repeat(10),'y'], 5)` → `[[0],[1]]`.
  - `translateLines` with fetch stubbed to gtx `gtxBody('A\n', 'B')` for input `['一', '二']` → `onBatch([0,1], ['A','B'])`, exactly 1 fetch call.
  - Input `['一\n続き', '二']`: the request URL's `q` decodes to `一 続き\n二`.
  - Batch answer `gtxBody('AB')` (1 line for 2) → falls back: `onBatch` receives `['A1','B1']` from two per-line responses (stub returns per call), total 3 fetch calls.
- [ ] **Step 2:** `bun run test src/lib/data/translate.test.ts` → the new tests FAIL (not exported).
- [ ] **Step 3: Implement.** `BATCH_CHARS = 1500`. Per batch: `text = indices.map(i => lines[i].replace(/\s*\n\s*/g, ' ')).join('\n')`; `fromGoogle(text,'ja',getGloss())`; split result on `\n`, trim; if count differs, `Promise.all(indices.map(i => translateSentence(lines[i])))` and use `.text`. Batches run sequentially.
- [ ] **Step 4:** same command → PASS.
- [ ] **Step 5: Commit** `Tori: batched sentence translation for the shadow player`.

### Task 2: Saved translation line + Translate All in the player

**Files:**
- Modify: `src/lib/shadow/types.ts` (`Cue.en?: string`), `src/lib/shadow/sub-parser.ts`, `src/routes/shadow.$sessionId.tsx`, `src/components/shadow/TranscriptRail.tsx`
- Test: `src/lib/shadow/sub-parser.test.ts`

**Interfaces:**
- Consumes: `translateLines`, `translateSentence` (Task 1 / existing).
- Produces (in `sub-parser.ts`, beside `mergeVi`): `export function missingTranslations(cues: Cue[], lang: Lang): number[]` and `export function withTranslations(cues: Cue[], lang: Lang, indices: number[], texts: string[]): Cue[]` (new array, other cues untouched).

- [ ] **Step 1: Failing tests:** `missingTranslations([{…vi:'x'},{…}], 'vi')` → `[1]`; same cues with `'en'` → `[0,1]`; `withTranslations(cues,'en',[1],['B'])[1].en === 'B'` and `[0]` is the same object and its `vi` is kept.
- [ ] **Step 2:** `bun run test src/lib/shadow/sub-parser.test.ts` → FAIL.
- [ ] **Step 3: Implement** the two helpers; then in the player:
  - Stage and rail show `cue[LANG]` (`lang={LANG}`, keep `data-vi`); rail search matches `cue[LANG]`.
  - Translate Line: on success `setSession(s => s && {...s, cues: withTranslations(s.cues, LANG, [index], [r.text])})`; transient state only for "Translating…" / "Translation unavailable.".
  - Toolbar button `L('Translate All','Dịch tất cả')`, shown while `missingTranslations(cues, LANG).length > 0`; disabled while running; progress `L('Translating d/n','Đang dịch d/n')` in the existing status span; each `onBatch` applies `withTranslations` via functional `setSession`; failure shows `L('Translation stopped. Try again later.','Đã dừng dịch. Thử lại sau.')`; an `alive` ref stops updates after unmount.
- [ ] **Step 4:** tests PASS; `bun run lint`.
- [ ] **Step 5: Commit** `Tori: shadow player keeps a translation line under every cue`.

### Task 3: Verb chain parts in the parser

**Files:**
- Modify: `src/lib/data/parse-sentence.ts` (`WordPart`, `verbSegment`, new `ENDINGS`)
- Test: `src/lib/data/parse-sentence.test.ts` (in `tokensToSegments (accurate mode)`)

**Interfaces:**
- Produces: `WordPart` gains `base?: string` (dictionary form when it differs from surface), `label?: string`, `grammar?: string[]` (slugs of `/grammar/$slug`). `verbSegment` sets `word.parts` when the chain has > 1 token (both the kana-native and the verb return).

ENDINGS (key = `baseOf(token)`; EN / VI label; slugs verified in `grammar-index.json.gz`):

| key | label | grammar |
|---|---|---|
| ます | Polite / Lịch sự | masu |
| です | Polite / Lịch sự | — |
| た, だ | Past / Quá khứ | — |
| ない, ぬ, ん | Negative / Phủ định | — |
| たい | Want to / Muốn | tai |
| う, よう | Volitional / Ý chí | ikou-kei |
| れる, られる | Passive or potential / Bị động hoặc khả năng | rareru-passive, rareru-potential |
| せる, させる | Causative / Sai khiến | saseru |
| て, で | て-form / Thể て | te-form |
| ちゃ, じゃ | ては (spoken) / ては (văn nói) | te-wa-ikenai |
| いる | ～ている | te-iru |
| ある | ～てある | te-aru |
| おく | ～ておく | te-oku |
| しまう, ちゃう, じゃう | ～てしまう | te-shimau-chau |
| みる | ～てみる | te-miru |
| いく, 行く | ～ていく | te-iku |
| くる, 来る | ～てくる | te-kuru |

The helper-verb rows apply only to tokens after the head; the head part gets `word` = `{ entry, isVerb, surface: headSurface, formLabel: null }` and no label.

- [ ] **Step 1: Failing tests:** `食べ/ませ/ん/でし/た` (existing fixture) → `parts.map(p => p.surface)` = `['食べ','ませ','ん','でし','た']`, `parts[1]` = `{ base:'ます', label:'Polite', grammar:['masu'] }` (plus surface/reading), `parts[0].word?.entry.id === 'v1'`; `走っ/て/き/まし/た` with 走る in dicts → `parts[2].grammar` = `['te-kuru']`, `parts[2].base === 'くる'`; a one-token verb `食べる` → `word.parts` undefined.
- [ ] **Step 2:** `bun run test src/lib/data/parse-sentence.test.ts` → new tests FAIL.
- [ ] **Step 3: Implement** `ENDINGS` and `chainParts(tokens, i, j)`; update the `parts` doc comment (compound OR verb chain).
- [ ] **Step 4:** whole file PASS (existing tests unchanged).
- [ ] **Step 5: Commit** `Tori: the parser keeps a verb's ending pieces with labels and grammar links`.

### Task 4: Dialog rendering, re-analysis, docs

**Files:**
- Modify: `src/components/parser/WordSummary.tsx` (Parts section), `src/lib/shadow/analyze.ts`, `src/lib/shadow/types.ts`, `src/routes/shadow.$sessionId.tsx`, `docs/decisions-and-caveats.md`
- Test: `src/components/parser/WordSummary.test.tsx` (create; follow `src/components/kanji/KanjiMeaning.test.tsx` setup)

**Interfaces:**
- Consumes: `WordPart.base/label/grammar` (Task 3).
- Produces: `export const ANALYSIS_VERSION = 2` in `analyze.ts`; `ShadowSession.analysis` gains `v?: number`.

- [ ] **Step 1: Failing test:** render `WordSummaryDialog` with a word whose parts are `[{surface:'食べ', word:…}, {surface:'ませ', base:'ます', label:'Polite', grammar:['masu']}]` → text `Polite` and `ます` present; a link with `href` ending `/grammar/masu`.
- [ ] **Step 2:** `bun run test src/components/parser/WordSummary.test.tsx` → FAIL.
- [ ] **Step 3: Implement:** each part chip shows surface, `base` (when set) and `label`; grammar slugs render as small links to `/grammar/$slug` with `target="_blank"` (keeps the player running). Heading stays `Parts`. Player: `stale = analysis?.lang !== LANG || analysis.v !== ANALYSIS_VERSION`; save `v: ANALYSIS_VERSION`. Add decision 93 (what, why, not built).
- [ ] **Step 4:** `bun run test`, `bun run lint`, `bun run build` → all green.
- [ ] **Step 5: Browser check** on `bun run preview`: open a saved session, Translate All fills lines in rail + stage, reload keeps them, tap a conjugated verb → Parts with labels/links; 390 px no horizontal overflow.
- [ ] **Step 6: Commit** `Tori: verb breakdown in the word dialog; decision 93`.
