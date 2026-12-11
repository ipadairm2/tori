# Shadow player: parallel translation line + verb breakdown

Approved by the owner 2026-12-11 ("A and A … GO"). Short design (small change).

## Why

Watching a video in `/shadow`, a line translated with **Translate Line**
disappears as soon as the next line plays: the page keeps one translation in
memory. The owner wants the Japanese line and its translation side by side for
the whole transcript. They also want to see how a conjugated verb is built
(食べられなかった) with links to Tori's grammar pages, which is the "grammar in
the shadowing" they asked for.

## Goals

1. **Parallel translation line.** Every cue shows its translation under the
   Japanese, in the focus stage and the transcript rail. The translation
   language follows the app language (EN mode → English, VI mode → Vietnamese).
   Translations are saved with the session, so they survive reloads and work
   offline.
2. **Translate All.** One button translates every line still missing a
   translation in the current language, in batches, with progress.
3. **Verb breakdown.** The word dialog lists the pieces of a merged verb
   chain (走っ + て + き + まし + た): each piece's dictionary form, a short
   label (て-form, polite, past, negative…), and a link to the grammar page when
   Tori has one (～てくる, ～たい…).

## Non-goals / not wanted

- Word saving and Anki export (owner said no).
- UniDic WASM, GPU transcription (owner and Claude agreed to drop).
- Adjective chains (美味しくなかった), sentence-level grammar detection (より, のに).

## Approaches (picked: A, A)

Translation: **A. Translate All button** (batched ~10 requests, saved) — picked.
B. Translate the current and next 10 lines while playing: fewer requests, but
the rail ahead stays blank.

Breakdown: **A. Keep the kuromoji tokens the parser already merges in
`verbSegment` and label each with a small ending table** — picked; reuses the
parser's analysis. B. Peel endings off the written surface with reverse rules:
more new code, wrong on irregular verbs.

## Design

### Translation
- `Cue` (`src/lib/shadow/types.ts`) gets `en?: string` next to `vi?`. The shown
  translation is `cue[LANG]`. Uploaded / YouTube Vietnamese subtitles keep
  filling `vi`.
- **Translate Line** writes its result into `session.cues[i][LANG]` (the session
  save effect persists it). Only "Translating…" / "Translation unavailable" stay
  in transient state.
- **Translate All** calls a new `translateLines(lines)` in
  `src/lib/data/translate.ts`: joins lines with `\n` into batches of at most
  ~1500 characters, one gtx request per batch, splits the answer on `\n`. A batch
  whose answer has a different line count falls back to per-line
  `translateSentence` for that batch. Results are written into the session as
  each batch finishes; a failure stops the run and keeps what was done.
- Rail search matches `cue[LANG]`. Blur (`V`) already covers every `data-vi`
  line.

### Verb breakdown
- `WordPart` (`src/lib/data/parse-sentence.ts`) gains `label?: string` and
  `grammar?: string` (a grammar slug).
- `verbSegment` attaches `word.parts` when the chain spans more than one
  token: one part per token, the head linked to the verb entry, each ending
  labelled from an `ENDINGS` table keyed by the token's base form (ます, た, ない,
  たい, れる/られる, せる/させる, て/で, いる, ある, おく, しまう, みる, いく,
  くる, う/よう, です, だ…). The grammar slugs come from
  `public/data/tori/grammar-index.json.gz`; endings with no grammar entry get a
  label only.
- `WordSummary.tsx` already renders `parts`. Add the label and a grammar link
  per part. The parser page gets the same breakdown for free.
- Saved sessions re-analyze once: `analysis` gets a version number, and a
  mismatch counts as stale, like a language change does today.

## Constraints

- `bun` only; `bun run test`, `bun run lint`, `bun run build` green.
- All interface strings use `L('en', 'vi')`; monochrome UI (decision 79).
- No new dependencies; no network calls except the translation requests the
  user starts.
- Docs updated in the same change: `docs/decisions-and-caveats.md` (new entry).

## Left to the builder

Exact batch size, the button's placement, and the label wording.
