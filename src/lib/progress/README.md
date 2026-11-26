# Unified progress

1. Progress stays at version 1. `exams` contains live section attempts,
   completed attempts, the mistake notebook, task completion, audit and critical
   revision statuses, and the exam furigana preference. Missing `exams` in old
   exports or Drive files becomes an empty exam document.
2. `loadProgress` merges the legacy `nihongo-mono:tori-exams:state` key into
   `nihongo-mono:progress:v1`. It removes the legacy key only after the unified
   write succeeds, so a quota/storage failure can retry without losing the source.
3. Completed attempts have UUIDs; legacy attempts deduplicate by paper, section,
   and completion timestamp. History is no longer capped at 50: two devices must
   retain both histories. The existing 1 MB Drive validation limit still applies.
4. Mutable exam records use per-field millisecond clocks. The latest edit wins;
   removals retain clocks so stale devices cannot restore cleared statuses or
   graduated mistakes. Equal-clock conflicts use a deterministic value ordering.
   Whole-exam resets retain a reset clock and preserve only subsequent work.
   Device clocks should be reasonably accurate, as with other timestamp-based sync.
5. The exam hook is an adapter over the progress document, not another storage
   key. Progress writes notify the provider and exam subscribers; imports, resets,
   Drive updates, and other browser tabs refresh both. Storage failure retains
   the current exam state in memory.
6. Production-preview verification used fresh Node Playwright runs at
   390/640/768/900 px with all font sizes at Largest: no document overflow,
   page errors, or console errors. It covered legacy migration, export/import,
   cross-tab reset/status refresh, Vietnamese displays and word summaries,
   chapter quizzes including expressions, and palette navigation.
   CDP measured 1,845,536 data bytes across 20 requests for a cold chapter 6
   vocabulary quiz. Canonical course IDs span several existing JLPT level files
   and ten extended word shards; no extended dictionary index was downloaded.
   Same Settings Again made zero additional data requests. At 4× CPU throttle,
   the measured cold-load maximum long task was 203 ms; the answer/finish/retry
   tour reached 217 ms for long tasks and 248 ms for event timing. These desktop
   measurements do not certify the slowest supported phone. Smaller cold course
   payloads would require changing the shared data packing/sharding contract,
   outside Codex's assigned files.
7. Course expressions can be entire kana phrases. The shared ruby wrapper now
   permits wrapping: its previous forced `white-space: nowrap` made a phrase
   such as `ありがとうございます` expand a 390 px quiz page to 640 px at Largest.
   Ruby segments retain their native reading layout.

Quiz chapter filtering resolves only selected course shards' canonical word
references through existing ID-routed loaders, then checks `row.ch`. It does not
load the full dictionary indexes. Course and dictionary quizzes record the same
word IDs in `verbs`, preserving one practice history. Meaning choices deduplicate
in the active gloss language and check answers by word ID.
The existing Word Type controls now include expressions and other non-verb
categories. Choosing a course source selects these too, so Minna phrases can be
quizzed. The owned quiz config adapter preserves those selections through URL
validation while keeping the shared quiz engine and canonical IDs unchanged.

Shared project docs and the Reading route belong to other agents in TORI-SPEC-2;
this change documents its decisions here to stay within Codex's assigned files.
The exam roadmap's `Attempt History · N/50` label is outside this scope and needs
to drop `/50` now that the unified store retains all attempts.
