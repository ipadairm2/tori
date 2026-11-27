# Shadow Player — Implementation Plan (v2: Compose, Don't Rebuild)

Interactive Japanese media shadowing and transcript player for Tori (YouTube + local media, Japanese ⇄ Vietnamese, offline-first).

- **Architecture philosophy:** Compose prebuilt, maintained engines with minimal glue code. Zero custom PyTorch/Whisper code, zero custom backend NLP pipelines, zero message brokers, and 100% zero-latency local browser interactions once a video is ingested.
- **Status:** Phase 1 core built 2026-11-27; where it differs from this plan, `docs/decisions-and-caveats.md` entry 88 wins. Phases 2 and 3 not built. Date verified: 2026-11-27.
- **Evidence legend:** **✔** verified from primary source (GitHub API, PyPI/npm registry, repo source/README, Tori workspace); **◇** engineering estimate; **?** spike-verified before Phase 2.

---

## 0. Executive Summary: What Custom Components Were Replaced

This revision eliminates heavy bespoke infrastructure in favor of prebuilt drop-in engines and browser-side WASM/Dexie execution:

| Earlier Custom Component (Removed) | Replaced With (Drop-In Engine) | Complexity & Resource Savings |
|---|---|---|
| Custom `whisperX` Python worker + PyTorch/CUDA Dockerfile + custom SQLite lease/heartbeat pull-queue (`shadow-asr` + `:8081` internal API) | Prebuilt OpenAI-compatible ASR container: **`onerahmet/openai-whisper-asr-webservice:latest-gpu`** (`ASR_ENGINE=whisperx`) or **`ghcr.io/speaches-ai/speaches:latest-cuda-12.6.3`** on the RTX 4060 laptop | **~0 lines of ML code.** Thin FastAPI calls standard `POST /v1/audio/transcriptions`. Auto-unloads VRAM on idle (`MODEL_IDLE_TIMEOUT`). |
| Custom server-side `fugashi` + UniDic 3.1.0 NLP pipeline + custom `scripts/build-shadow-lookup.ts` (`lookup.sqlite` builder) baked into VM image | **Client-side WASM in a Web Worker:** Tori's existing `kuromoji` + `parse-sentence.ts` (zero extra deps) OR **`lindera-wasm@7.0.0`** (Rust→WASM + OPFS `lindera-unidic-7.0.0.zip`, 44.2 MB) + Tori's existing JMdict/Vietnamese shards; optional prebuilt **`ichiran`** Docker service for deep grammar | **Removes ~850 MB from VM image** and eliminates the need for a second Proxmox VM. Phase 1 needs zero backend NLP containers. |
| Separate `shadow-worker` container + SQLite job-queue polling + Redis/Celery | **Single thin FastAPI container** (`shadow-api`, ~300 LOC) with in-process `asyncio` task runner + **Server-Sent Events (SSE)** progress stream + `/data/cache` JSON cache | **1 container on VM 101** (~80–120 MB RSS ◇), zero brokers, live push UX instead of polling loops. |
| Custom subtitle sync DSP / alignment glue | Prebuilt **`ghcr.io/smacke/ffsubsync:latest`** (or `ffsubsync`'s own in-browser `ffmpeg.wasm` mode ✔) + optional **`alass-cli`** binary for ad-break splits | Zero custom VAD/DSP code. |
| Dedicated 4 GB `tori-api` Proxmox VM | Runs directly on existing **VM 101 (`tori`: 2 vCPU / 2 GB RAM / 16 GB disk)** beside Caddy | Zero new VM provisioning. |

### Core Architectural Decisions

| # | Decision | Rationale |
|---|---|---|
| **D1** | **Phase 1 Japanese NLP runs 100% in the browser** via a Web Worker (`lindera-wasm` + OPFS UniDic, with Tori's existing `kuromoji` + `parse-sentence.ts` as zero-download immediate path), reusing Tori's `deconjugate()`/`conjugate()` and JMdict/Vietnamese shards. | Zero backend NLP containers, zero server RAM bloat, instant offline re-analysis, single TypeScript codebase. Prebuilt `ichiran` Docker stays an optional Phase 2+ power-user add-on (`ICHIRAN_URL`). |
| **D2** | **Thin FastAPI orchestrator (`shadow-api`) is strictly glue:** fetch YouTube captions (`youtube-transcript-api` → `yt-dlp`) or extract audio (`yt-dlp` + `ffmpeg`) → call prebuilt OpenAI-compatible ASR (`speaches` or `whisper-asr-webservice`) → translate → stream progress via **SSE** → return one normalized JSON payload. | Keeps VM 101 lean (~100 MB RSS ◇), isolates YouTube churn to one tiny container, and keeps all ML weights off the VM. |
| **D3** | **Drop-in ASR speaks OpenAI `/v1/audio/transcriptions`:** run `onerahmet/openai-whisper-asr-webservice:latest-gpu` (`ASR_ENGINE=whisperx` for wav2vec2 Japanese alignment) or `ghcr.io/speaches-ai/speaches:latest-cuda-12.6.3` (`faster-whisper` + SSE streaming) on the RTX 4060 laptop (or `:latest-cpu` anywhere). | Both containers share the exact same HTTP contract (`ASR_BASE_URL`). Swapping engines is a one-line `.env` change. |
| **D4** | **Local-first Dexie.js persistence:** once processed, the full session (timestamps, morpheme tokens, grammar chunks, deconjugation trees, pinned JMdict + Vietnamese definitions, translations, notes, saved words) lives in IndexedDB. Clicking words, toggling furigana, blurring translations, and A-B looping make **zero network calls**. | Instant UI latency (< 5 ms token inspect) and true offline transcript study. (YouTube video playback itself still needs internet; local media works 100% offline via optional OPFS copy.) |
| **D5** | **Side-car opt-in preserving Tori's static-SPA contract:** `/shadow` API features gate behind `VITE_SHADOW_API=/shadow-api` (same pattern as Drive sync's `VITE_GOOGLE_CLIENT_ID`). Even without `VITE_SHADOW_API`, local video/audio + `.srt`/`.vtt` shadowing works 100% statically in the browser. | Respects `AGENTS.md` ("Static hosting, no backend") and degrades cleanly if the backend container is stopped. Approved; log as `docs/decisions-and-caveats.md` entry `#88` in Phase 1. |

### Locked Kickoff Decisions (Approved — Ready to Build)
1. **POS underline styling (Owner decision):** Strict monochrome via Tori's existing `.parser-underline` CSS variables (`--pos-style` / `--pos-width`, zero chroma, honoring Decision 79) — `verb`: `solid 2px`, `noun`: `dotted 2px`, `adjective`: `dashed 2px`, `adverb`: `double 3px`, `particle`/`other`: muted hairline or none.
2. **Side-car API on VM 101 (D5):** Approved — deploy 1 lightweight Docker container (`shadow-api`, ~100 MB RSS, `mem_limit: 512m`) behind existing host Caddy `/shadow-api/*`, gated by `VITE_SHADOW_API=/shadow-api` and logged as decision `#88`.
3. **Phase 1 browser tokenizer default:** Ship Phase 1a immediately with Tori's already-bundled lazy `kuromoji` (~17 MB IPADIC + existing `parse-sentence.ts`, zero new packages) for instant MVP delivery, and add **`lindera-wasm@7.0.0` + OPFS `lindera-unidic-7.0.0.zip` (44.2 MB)** in Phase 1b as an opt-in **"High-Accuracy UniDic (WASM)"** toggle (`localStorage` `nihongo-mono:shadow-unidic`, consent-gated like Smart Parsing/OCR).
4. **Personal-use YouTube audio extraction scope (Phase 2):** Single-user study mode behind Cloudflare Access (`SHADOW_AUTH_MODE=cloudflare_access`); ephemeral audio is extracted to `/tmp` tmpfs only when captions miss/fail quality gate and deleted immediately in `finally:` after ASR returns — never stored or redistributed.

---

## 1. Existing Tori Workspace Assets & Constraints ✔

Directly verified in `package.json`, `AGENTS.md`, `docs/architecture.md`, `docs/self-hosting.md`, and `scripts/gen-csp.ts`:

- **Frontend stack:** React 19, Vite 8, TypeScript ~6.0 (`verbatimModuleSyntax`, `erasableSyntaxOnly` — no `enum`), TanStack Router (file-based, `autoCodeSplitting`), Tailwind v4, Bun (`bun install`, Playwright always under `node`).
- **Already-built Japanese NLP & dictionary assets (reuse!):**
  - `src/lib/data/kuromoji.ts`: lazy IPADIC (~17 MB) loader with progress & HTTP cache.
  - `src/lib/data/parse-sentence.ts` (~1.6k lines): `tokensToSegments`, compound merging, POS buckets (`PosKey`), homograph disambiguation, and "Could Also Be" alternates.
  - `src/lib/data/deconjugate.ts` + `src/lib/conjugation/{conjugate,adjective}.ts`: rule-based deconjugation with the *honest-boundary rule* (60+ unit tests).
  - `src/lib/data/loader.ts` + `public/data/`: full JMdict (JLPT + sharded Beyond tier: 128 verb / 512 vocab shards, 20–70 KB each) + Vietnamese overlays (`src/lib/data/vi.ts`, `ExampleSentence.vi`). Note: **verb and vocab JMdict IDs can collide** → always store `{ kind: 'verb' | 'vocab', id }`.
  - `src/components/parser/WordSummary.tsx`: reusable summary dialog (furigana, conjugation form, meanings, kanji cards, "Could Also Be").
  - `src/lib/data/translate.ts`: zero-key client translation chain (`gtx` → `MyMemory`) for on-demand single-line fallback.
  - `src/lib/lang.ts`: bilingual `L('English', 'Tiếng Việt')` helper (Title Case English).
- **Hard invariants from `AGENTS.md`:**
  - Never import multi-MB JSON through the JS module graph; measure transfers with CDP `encodedDataLength`.
  - `<ruby>` is expensive in Chromium → virtualize long transcripts and **never re-render rows on every animation frame**.
  - Motion is pure CSS (≤ 150 ms, `transform`/`opacity` only, `prefers-reduced-motion` clamped).
  - CSP is generated per build by `scripts/gen-csp.ts` (`dist/_headers`, `dist-server/headers.caddy`, `vercel.json`) — YouTube origins must be added there. (`'wasm-unsafe-eval'` is **already enabled** for `tesseract-wasm`, so `lindera-wasm` needs zero CSP relaxation!)
  - Tori is **MIT** → AGPL/GPL repos (`asbplayer`, `Memento`, `alass`) are architecture references / external CLI binaries only — never copied or linked.
- **Hardware reality:**
  - **Proxmox VM 101 (`tori`):** 2 vCPU, 2 GB RAM (balloon 1 GB), 16 GB disk, Debian 13, host Caddy behind nginx + Cloudflare (✔ `docs/self-hosting.md`).
  - **Local GPU Laptop:** Ryzen 9 7940HS, 32 GB RAM, **NVIDIA RTX 4060 Laptop (7.77 GiB VRAM)**, 458 GB free disk, home LAN `192.168.10.x` (✔ probed).

---

## 2. Repository & Drop-In Engine Evaluation Matrix

All repo dates, licenses, npm sizes, and Docker tags verified on 2026-11-27 (**✔**).

### 2.1 Media Ingestion, ASR & Sync Engines

| Repo / Engine | Lang | Maintenance (✔) | License (✔) | Footprint & Deployment | Japanese Accuracy / Limitations | Verdict |
|---|---|---|---|---|---|---|
| `jdepoix/youtube-transcript-api` | Python | v1.2.5 (2026-11-05), pushed 2026-11-09; 8.7k★ | MIT | Tiny (`requests` only) inside `shadow-api` | Fast cue-level `start/duration/text`, exposes `is_generated` and `translate('vi')`. Raises `PoTokenRequired` on `&exp=xpe` (✔ source); cookie auth currently broken (README). | **Adopt** (Phase 1 fast path inside thin orchestrator). |
| `yt-dlp/yt-dlp` | Python | v2026.11.23, daily commits; 211k★ | Unlicense | ~100 MB RSS per run ◇ + `ffmpeg` (+ `deno` for `yt-dlp-ejs` ✔ README) | Supports `--write-subs --write-auto-subs --sub-format json3 --skip-download`, `-x --audio-format`, `--cookies`, `--extractor-args "youtube:po_token=..."`. Essential when `ytapi` is blocked or audio is needed. | **Adopt** (Phase 1 caption fallback + Phase 2 audio extraction). |
| `ahmetoner/whisper-asr-webservice` (`onerahmet/openai-whisper-asr-webservice`) | Python / Docker | **v2.0.0 (2026-11-25)**; 3.4k★ | MIT (PyAV/FFmpeg LGPLv3) | Drop-in Docker `:latest` (CPU) / `:latest-gpu` (CUDA). Supports `MODEL_IDLE_TIMEOUT` to auto-free VRAM ✔ | Exposes OpenAI `/v1/audio/transcriptions` with **3 switchable engines**: `ASR_ENGINE=faster_whisper \| openai_whisper \| whisperx` ✔. Setting `whisperx` gives Japanese `wav2vec2-large-xlsr-53-japanese` word alignment out of the box with **zero custom ML code**. | **Adopt (Primary Phase 2 drop-in ASR on 4060 laptop)** — best single container for WhisperX alignment. |
| `speaches-ai/speaches` (`ghcr.io/speaches-ai/speaches`) | Python / Docker | Pushed **2026-11-27**; v0.9.0-rc.3; 3.8k★ | MIT | Drop-in Docker `:latest-cuda-12.6.3` / `:latest-cpu` ✔; dynamic model load/unload | OpenAI `/v1/audio/transcriptions` with `response_format=verbose_json`, `timestamp_granularities[]=word`, plus **native SSE streaming transcription** ✔. Uses `faster-whisper` (cross-attention DTW word timestamps rather than wav2vec2 phoneme alignment). | **Adopt (Swappable Phase 2 drop-in ASR)** — identical OpenAI API; ideal for fast streaming/CPU fallback. |
| `m-bain/whisperX` (raw library) | Python | v3.8.6, pushed 2026-11-21; 25.8k★ | BSD-2-Clause | Heavy (`torch~=2.8`, `pyannote-audio>=4`, CUDA 12.8) | Aligns `ja` at character level via `jonatasgrosman/wav2vec2-large-xlsr-53-japanese` (2,341-symbol vocab; measured **99.86% char / 99.56% kanji coverage** on Tori's 2,062 grammar examples ✔). | **Consumed via drop-in container** (`whisper-asr-webservice` with `ASR_ENGINE=whisperx`) — never installed directly in `shadow-api`. |
| `Nyralei/whisperx-api-server` | Python / Docker | v1.4.1.2, pushed 2026-11-12; 96★ | GPL-3.0 | Standalone `cuda`/`cpu` profiles + optional Kafka mode | OpenAI `/v1/audio/transcriptions` with `-F align=true`, live stage status. | **Optional / Phase 2 backup** — heavier than `whisper-asr-webservice` and smaller community (96★ vs 3.4k★). |
| `smacke/ffsubsync` | Python / Docker / WASM | v0.5.1 (2026-07-24); 8k★ | MIT | Prebuilt **`ghcr.io/smacke/ffsubsync:latest`** ✔ + in-browser `ffmpeg.wasm` web mode ✔ | Language-agnostic VAD alignment; fixes offset + framerate; `--multi-segment-sync` for long videos. | **Adopt (Phase 3)** — drop-in container/CLI or client-side WASM. |
| `kaegi/alass` | Rust | v2.0.0 (2019), last push 2023-12; 1.5k★ | GPL-3.0 | Static binary + ffmpeg (~15–30 s/movie ✔) | Handles **mid-roll ad-break splits** (`--split-penalty 10`). Dormant; GPL-3.0. | **Optional / Phase 3** — external CLI subprocess only when splits fail `ffsubsync`. |
| `jossieb/lyrics-sync` | Python | Pushed 2026-01; 3★ | None declared | Heavy frozen deps (demucs, Flask) | Dutch phonetic matching; no license. | **Skip**. |

### 2.2 Japanese Tokenization, Furigana & Grammar Engines

| Repo / Engine | Lang | Maintenance (✔) | License (✔) | Footprint & Deployment | Japanese Accuracy / Limitations | Verdict |
|---|---|---|---|---|---|---|
| **`lindera/lindera` (`lindera-wasm`)** | Rust → WASM | **v7.0.0 (2026-11-21)**, pushed **2026-11-27**; 711★ | MIT | **2.2 MB** npm WASM ✔ + runtime OPFS dict zip: `ipadic` **10 MB** or `unidic` **44.2 MB** ✔. Needs `'wasm-unsafe-eval'` (already in Tori CSP ✔). | Rust MeCab port running inside a **browser Web Worker**. `lindera-unidic-7.0.0.zip` (UniDic 2.1.2) gives `orthBase`, contextual readings, POS, and conjugation type/form — significantly cleaner than 2007 IPADIC with zero server load. | **Adopt (Primary Phase 1 client-side WASM engine)**. |
| `atilika/kuromoji` (`kuromoji` 0.1.2 in Tori) | Java / JS | Dormant (2023); 1k★ | Apache-2.0 | **Already in Tori** (~17 MB lazy IPADIC ✔) | Works out of the box with Tori's battle-tested `parse-sentence.ts` (`tokensToSegments`, homograph rules, compound merge). 2007 IPADIC quirks already mitigated by Tori. | **Adopt (Zero-download Phase 1 fallback/default)** until user enables UniDic WASM. |
| `tshatrov/ichiran` | Common Lisp + Postgres | `ichiran-260118`, pushed 2026-10-17; 412★ | MIT (JMdict CC BY-SA) | Prebuilt Docker Compose (SBCL + Postgres); **~4.7 GB pgdata**, `shm_size: 1gb` ✔. No built-in REST API (`ichiran-cli` only; community wrappers dormant). | Gold-standard learner segmentation + recursive conjugation trees (`ichi.moe`). Way too heavy for VM 101 (2 GB RAM / 16 GB disk), but runs fine on the 32 GB laptop as an optional service. | **Optional / Phase 2+ (Laptop drop-in)** — pluggable behind `ICHIRAN_URL` if learner wants `ichi.moe` trees beyond WASM. |
| `polm/fugashi` (+ UniDic) | Cython/C++ | v1.5.2 (2025-10-24); 538★ | MIT / BSD-3 | Requires Python server + 45 MB (`unidic-lite`) or 770 MB (`unidic` 3.1.0) ✔ | Great server tokenizer, but moving tokenization into `lindera-wasm` eliminates server NLP state entirely. | **Skip (Replaced by `lindera-wasm`)** — keep only as fallback if WASM UniDic 2.1.2 proves inadequate vs 3.1.0. |
| `moikdev/himotoki-py` (`msr2903/himotoki`) | Python / Rust WIP | v0.3.2 (2026-09), created 2026-01; 8★ | MIT | ~3 GB SQLite generated on first run (10–20 min) ✔ | Nice conjugation tree, but very young (8★, 1 author) and too large for VM 101. | **Skip / Reference Only**. |
| `hexenq/kuroshiro` | JS | v1.2.1 (2026-10); 1k★ | MIT | Wrapper over kuromoji/MeCab | Redundant — Tori already builds `<ruby>` via `FuriganaSegment` + `pairFurigana`. | **Skip**. |
| `asbplayer/asbplayer` | TypeScript | v1.23.0 (2026-11-13), pushed **2026-11-27**; 1.5k★ | **AGPL-3.0** | Browser SPA / extension | Best-in-class playback sync (`AnimationFrameTimingDriver`, `SubtitleCollection`, `AutoPauseController`). | **Reference Only** (clean-room MIT reimplementation of sync loop & shadowing ergonomics). |
| `ripose-jp/Memento` | C++/Qt 6 | v2.1.0 (2026-11-21); 1.5k★ | **GPL-2.0** | Desktop mpv player | Validates MeCab → deconjugation → JMdict lookup architecture. | **Reference Only**. |

---

## 3. Simplified System Architecture ("Compose, Don't Rebuild")

### 3.1 End-to-End Pipeline

```mermaid
flowchart LR
  subgraph Browser["Browser — Tori SPA (React 19 + Web Worker + Dexie.js)"]
    UI["Dual-Pane Shadow UI<br/>Left: Video + Active Sentence<br/>Right: Synced JA/VI Rail"]
    SSE["SSE Client<br/>EventSource progress"]
    WW["NLP Web Worker<br/>lindera-wasm (OPFS UniDic)<br/>or Tori kuromoji + parse-sentence.ts<br/>+ deconjugate() + JMdict shards"]
    DEX[("Dexie.js (IndexedDB)<br/>sessions · segments · dictEntries<br/>savedWords · notes · overrides<br/>(0 network calls post-ingest)")]
    LOCAL["Local Media + .srt/.vtt<br/>(100% static, works without API)"]
  end

  subgraph VM["Proxmox VM 101 (2 vCPU / 2 GB / 16 GB) — 1 Custom Container"]
    CADDY["Existing Host Caddy<br/>/shadow-api/* (flush_interval -1)"]
    API["shadow-api (FastAPI, ~300 LOC)<br/>Thin Orchestrator + SSE<br/>ytapi → yt-dlp + ffmpeg<br/>+ /data/cache JSON"]
  end

  subgraph DropIns["Prebuilt Drop-In Containers (On-Demand, Laptop LAN or VM)"]
    ASR["Drop-In ASR (RTX 4060 Laptop)<br/>whisper-asr-webservice (whisperx)<br/>OR speaches (faster-whisper)<br/>POST /v1/audio/transcriptions"]
    SYNC["Phase 3 Drop-In Sync<br/>ghcr.io/smacke/ffsubsync<br/>(or browser ffmpeg.wasm)"]
    ICH["Optional Phase 2+ Deep Grammar<br/>tshatrov/ichiran (Laptop only)"]
  end

  YT[(YouTube)]

  UI -->|"POST /shadow-api/v1/ingest"| CADDY --> API
  API -.->|"SSE: captions → ASR → translate → ready"| SSE
  API -->|"1. Captions / Audio"| YT
  API -->|"2. Phase 2 fallback (OpenAI API)"| ASR
  API -.->|"Optional deep grammar"| ICH
  API -.->|"Phase 3 subtitle sync"| SYNC
  SSE -->|"3. Normalized RawTranscript JSON"| WW --> DEX --> UI
  LOCAL --> WW
```

### 3.2 Explicit Evaluation: Can Phase 1 Run Mostly / Entirely Client-Side via WASM?

**Yes — 90% of Phase 1 runs in the browser, and local-media shadowing runs 100% in the browser.**

| Stage | Can it run in browser? | Why / Decision |
|---|---|---|
| **YouTube caption fetching** | **No** (CORS + InnerTube PO Tokens / bot checks block browser `fetch` to YouTube timedtext). | Requires the **1 tiny `shadow-api` container** on VM 101 (`youtube-transcript-api` → `yt-dlp`) to bypass CORS and leverage the home residential IP. |
| **Japanese tokenization + readings** | **Yes!** `lindera-wasm@7.0.0` (2.2 MB WASM + 44.2 MB OPFS UniDic zip, MIT) OR Tori's existing `kuromoji` (~17 MB IPADIC) running inside a Web Worker. | **Keep 100% client-side in Phase 1.** Tokenizing a 1,200-line (60 min) transcript in Rust WASM takes ~150–400 ms ◇ off the main thread — faster than a server round trip and uses **0 MB on VM 101**. |
| **Grammar chunking & recursive deconjugation** | **Yes!** Tori already ships `parse-sentence.ts`, `deconjugate.ts`, `conjugate.ts`, and `adjective.ts` (MIT, 60+ tests). | **Keep 100% client-side.** Unifies `/parser` and `/shadow` logic; persisted to Dexie so it runs once per video. |
| **JMdict + Vietnamese dictionary lookup** | **Yes!** Tori already ships sharded JMdict (`jlpt` + `verbs-ext` 128 + `vocab-ext` 512) + Vietnamese overlays (`src/lib/data/vi.ts`). | **Keep 100% client-side.** Batch-pin distinct word entries into Dexie `dictEntries` on ingest → 0 network calls on clicks thereafter. |
| **Vietnamese subtitle translation** | **Mostly:** YT official/auto-translated `vi` track comes from `shadow-api`; missing lines fall back to Tori's existing client `translate.ts` (`gtx` → `MyMemory`) or Phase 2 batch MT. | Works in Phase 1 with zero ML models on the VM. |
| **Local `.mp4`/`.mp3` + `.srt`/`.vtt` shadowing** | **100% browser-only!** File picker / OPFS + `sub-parser.ts` + Web Worker WASM + Dexie. | Works even when `shadow-api` is offline or `VITE_SHADOW_API` is unset. |

**Bottom line on grammar engines (`ichiran` vs. `lindera-wasm` vs. `kuromoji`):**
- **Phase 1 commits to Client-Side WASM (`lindera-wasm` UniDic + Tori's existing TS chunker/deconjugator/JMdict shards, with existing `kuromoji` as zero-download fallback).**
- `ichiran` (Common Lisp + Postgres, 4.7 GB disk, ~1.5 GB RAM) is **never** deployed on VM 101. Because `ProcessedMedia` uses a clean `GrammarChunk` / `DeconjugationStep[]` contract, a prebuilt `ichiran` container on the 32 GB laptop can optionally be plugged in later via `ICHIRAN_URL` without changing the frontend data model or UI.

### 3.3 Minimal Single-VM Docker Compose Stack

No Celery. No RabbitMQ. No Redis. No PostgreSQL on VM 101. No separate worker container.

```yaml
# VM 101: deploy/shadow/compose.yml (1 custom container — ~100 MB RSS ◇)
services:
  shadow-api:
    image: ghcr.io/<owner>/tori-shadow-api:${TAG}   # python:3.12-slim + fastapi + ytapi + yt-dlp + ffmpeg (+ deno if S2 requires)
    restart: unless-stopped
    ports:
      - "127.0.0.1:8080:8080"                       # reverse-proxied by host Caddy at /shadow-api/*
    environment:
      SHADOW_AUTH_MODE: cloudflare_access           # or bearer_token
      ASR_BASE_URL: "http://192.168.10.37:9000/v1"  # Phase 2: laptop drop-in ASR (optional; auto-probed)
      ASR_MODEL: "large-v3"
      MT_BASE_URL: ""                               # Phase 2: optional OpenAI-compatible LLM / MT endpoint
      FFSUBSYNC_URL: ""                             # Phase 3: optional ffsubsync container
    volumes:
      - shadow-cache:/data                          # cached RawTranscript JSON (LRU 500 MB) + ephemeral audio (/tmp)
    user: "10001"
    read_only: true
    tmpfs: ["/tmp:size=256m"]
    mem_limit: 512m
    healthcheck:
      test: ["CMD", "python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8080/shadow-api/v1/health')"]
      interval: 30s
      timeout: 5s
      retries: 3

volumes:
  shadow-cache:
```

**Phase 2 Drop-In ASR on RTX 4060 Laptop (zero custom code — run stock image):**
```yaml
# Laptop: deploy/shadow/compose.asr.yml
services:
  # Option A (Recommended for Japanese wav2vec2 word alignment):
  whisperx-asr:
    image: onerahmet/openai-whisper-asr-webservice:latest-gpu
    ports: ["9000:9000"]
    environment:
      ASR_ENGINE: whisperx
      ASR_MODEL: large-v3
      ASR_DEVICE: cuda
      MODEL_IDLE_TIMEOUT: "300"     # auto-unloads VRAM after 5 min idle
    volumes: ["asr-cache:/root/.cache"]
    deploy:
      resources:
        reservations:
          devices: [{ driver: nvidia, count: 1, capabilities: [gpu] }]

  # Option B (Swappable alternative — faster-whisper + SSE streaming):
  # speaches:
  #   image: ghcr.io/speaches-ai/speaches:latest-cuda-12.6.3
  #   ports: ["9000:8000"]
  #   volumes: ["asr-cache:/home/ubuntu/.cache/huggingface/hub"]
volumes:
  asr-cache:
```

### 3.4 Modern Async UX with Server-Sent Events (SSE)

Every ingest/upgrade action uses **SSE** (`text/event-stream`) rather than blocking HTTP requests or client polling loops:

1. Client sends `POST /shadow-api/v1/ingest` `{ url, preferManual, forceAsr, includeVi }` → immediately receives `202 { jobId, streamUrl }` (or `200 { cached: true, payload }` on cache hit).
2. Client opens `new EventSource(streamUrl)` (or `fetch` streaming reader when sending `Authorization: Bearer` headers, since native `EventSource` cannot send custom headers — Cloudflare Access cookies work automatically with `EventSource`).
3. FastAPI emits structured SSE frames with monotonic `id:` (supports `Last-Event-ID` reconnect):
   ```text
   id: 1
   event: progress
   data: {"stage":"fetching_captions","progress":0.15,"label":"Fetching captions"}

   id: 2
   event: progress
   data: {"stage":"transcribing_aligning","progress":0.55,"label":"Transcribing & aligning audio"}

   id: 3
   event: progress
   data: {"stage":"translating","progress":0.85,"label":"Translating to Vietnamese"}

   id: 4
   event: ready
   data: {"sessionUrl":"/shadow-api/v1/cache/<videoId>"}
   ```
4. Client downloads the compact gzipped `RawTranscriptPayload` once, hands it to the **local NLP Web Worker** (updating the same UI progress bar seamlessly through `"Analyzing grammar"` → `"Pinning offline dictionary"` → `"Ready"`), writes everything to Dexie.js, and opens the player.
5. **Proxy hygiene:** Host Caddy route sets `flush_interval -1`, and FastAPI sets `Cache-Control: no-cache` + `X-Accel-Buffering: no` so neither Caddy nor nginx/Cloudflare buffers SSE chunks.

### 3.5 Caption Quality Gate & Vietnamese Translation Chain

- **Caption quality gate (fast, no audio needed):** score manual JA (+0.35), auto JA (+0.05), reading speed 3–12 chars/s (+0.15), cue duration ≤ 3 s (+0.10), ≥ 40% kana/kanji (+0.10), monotonic timestamps (+0.10), coverage ≥ 60% (+0.15).
  - Manual JA `q ≥ 0.7` → use directly (fast path, ~1–2 s total).
  - Auto JA `q ≥ 0.6` → accept immediately and show an **"Upgrade With WhisperX"** button.
  - Missing or `q < 0.6` → automatically fall back to Phase 2 drop-in ASR (if `ASR_BASE_URL` is reachable) or prompt user to upload `.srt`/`.vtt` / start laptop ASR container.
- **Vietnamese translation priority:**
  1. Uploaded Vietnamese `.srt`/`.vtt` (aligned by max time overlap).
  2. Official YouTube `vi` track.
  3. YouTube auto-translate (`transcript.translate('vi')` ✔ in `youtube-transcript-api`).
  4. Optional batch MT via OpenAI-compatible `MT_BASE_URL` (30-line context windows, strict JSON array keyed by `idx`; evaluated against Tori's `ExampleSentence.vi` in Spike S4).
  5. Per-line on-demand fallback using Tori's existing `src/lib/data/translate.ts` (`gtx` → `MyMemory`).

---

## 4. Data Contracts & Dexie.js Local-First Schema

**Core invariant:** After ingest completes, **all** grammar analysis, furigana segments, deconjugation trees, JMdict definitions (with Vietnamese glosses), translations, and user annotations live in Dexie.js. Clicking any word or reopening a session performs **zero network requests**.

### 4.1 Wire Contract (`shadow-api` → Browser)

The backend only returns raw timed cues + optional word timestamps + optional pre-fetched translations (keeping `shadow-api` completely NLP-agnostic):

```ts
// Returned by GET /shadow-api/v1/cache/{id} (gzip + ETag)
export interface RawTranscriptPayload {
  schemaVersion: 1
  source:
    | { kind: 'youtube'; videoId: string; url: string; title: string; channel?: string; durationSec: number; thumbnail?: string }
    | { kind: 'local'; fileName: string; mimeType: string; sizeBytes: number; durationSec?: number; fingerprint: string }
  origin: 'youtube-manual' | 'youtube-auto' | 'asr-whisperx' | 'asr-speaches' | 'uploaded-subtitle'
  quality: { score: number; flags: string[] }
  timing: 'line' | 'word'
  cues: Array<{
    idx: number
    start: number        // seconds
    end: number          // seconds
    text: string         // Japanese text (original, not NFKC-mutated)
    words?: Array<{ text: string; start: number; end: number; score?: number }>
    vi?: string
    en?: string
  }>
  translations: Array<{
    lang: 'vi' | 'en'
    kind: 'official' | 'auto-translate' | 'machine' | 'user'
    provider: string
    model?: string
  }>
  /** Optional: populated only if optional drop-in ichiran container was used. */
  preAnalyzedChunks?: Record<number, GrammarChunk[]>
}
```

### 4.2 Browser & Dexie.js Types (`src/lib/shadow/types.ts`)

```ts
import type { FuriganaSegment } from '@/lib/data/types'

export type PosBucket = 'verb' | 'noun' | 'adjective' | 'adverb' | 'particle' | 'other' // matches Tori PosKey
export type TimingGrain = 'line' | 'word' | 'interpolated'

export interface PipelineVersions {
  schema: 1
  analyzer: string           // 'lindera-wasm@7.0.0+unidic' | 'kuromoji@0.1.2+ipadic' | 'ichiran'
  jmdictData: string         // Tori offline-manifest version hash
  enrich: number             // client chunker/deconjugator version
}

export interface MediaSession {
  id: string                 // uuid
  sourceKind: 'youtube' | 'local'
  sourceKey: string          // YouTube videoId or local sha256(first 1 MiB)+size
  source: RawTranscriptPayload['source']
  origin: RawTranscriptPayload['origin']
  timing: TimingGrain
  quality: { score: number; flags: string[] }
  translations: RawTranscriptPayload['translations']
  pipeline: PipelineVersions
  segmentCount: number
  userOffsetMs: number       // manual sync shift
  lastPositionSec: number
  prefs: {
    rate: number
    blurVi: boolean
    showFurigana: boolean
    loopMode: 'off' | 'line' | 'range'
    shadowPause: boolean
  }
  createdAt: number
  updatedAt: number
  lastOpenedAt: number
}

export interface DictRef {
  kind: 'verb' | 'vocab'     // required: JMdict ids collide between Tori verb & vocab pools
  id: string                 // JMdict sequence id (WordBase.id)
  score: number              // 0..1 rank
  why: 'surface+reading' | 'lemma+reading' | 'lemma' | 'reading-only'
}

export interface MorphemeToken {
  i: number
  s: string                  // surface text
  o: [number, number]        // [start, end) UTF-16 offsets in segment.text
  t?: [number, number]       // word-level [start, end) sec (from WhisperX / Speaches)
  tg?: TimingGrain
  pos: PosBucket
  posRaw: string[]           // UniDic / IPADIC POS tuple
  lemma: string              // dictionary headword
  orthBase: string           // written base form (e.g. 食べる)
  reading: string            // katakana contextual reading for surface
  cType?: string
  cForm?: string
  ruby: FuriganaSegment[]    // Tori ruby segments for `s`
  dict?: DictRef[]
  literal?: 'latin' | 'digit' | 'symbol'
}

export interface DeconjugationStep {
  from: string               // e.g. 食べられなかった
  to: string                 // e.g. 食べられない
  rule: string               // 'past' | 'negative' | 'potential-passive' | 'causative' | 'te' | 'polite' | …
  label: { en: string; vi: string }
  via: number[]              // segment-local token indices
  verified: boolean          // true iff Tori conjugate()/inflectAdjective() reproduces surface
}

export interface GrammarChunk {
  id: number
  tokens: [number, number]   // [first, last] inclusive
  head: number               // content-word token index
  surface: string
  pos: PosBucket
  chain: DeconjugationStep[] // outermost → dictionary form
  dict: DictRef[]            // up to 4 ranked candidates ("Could Also Be")
}

export interface TranscriptSegment {
  sessionId: string
  idx: number
  start: number
  end: number
  activeEnd: number          // clamped to next.start for clean single-line display
  text: string
  timing: TimingGrain
  tokens: MorphemeToken[]
  chunks: GrammarChunk[]
  vi?: string
  en?: string
  lemmaKeys: string[]        // `${kind}:${id}` or `lemma:${orthBase}` (multiEntry index)
  flags?: Array<'overlap' | 'music' | 'low-score'>
}

export interface DictEntry { // Pinned offline snapshot of Tori WordBase (≤ 6 senses)
  key: string                // `${kind}:${id}`
  kind: 'verb' | 'vocab'
  id: string
  kanji: string
  kana: string
  romaji: string
  furigana: FuriganaSegment[]
  pos: string
  senses: Array<{ gloss: string[]; glossVi?: string[] }>
  vi?: string                // Tori Vietnamese lexicon meaning
  common: boolean
  jlpt: 0 | 1 | 2 | 3 | 4 | 5
  forms: string[]            // kanji + kana forms for offline surface search
  kanjiChars: string[]
  dataVersion: string
  fetchedAt: number
}

export interface SavedWord {
  id: string
  key: string                // unique DictEntry.key
  status: 'new' | 'learning' | 'known'
  contexts: Array<{ sessionId: string; segIdx: number; sentence: string; startSec: number; endSec: number; addedAt: number }>
  note?: string
  createdAt: number
  updatedAt: number
}
```

### 4.3 Dexie.js v1 Tables & Zero-Network Enrichment (`src/lib/shadow/db.ts`)

```ts
// Dexie 4.4.7 + dexie-react-hooks 4.4.0 (Apache-2.0, React 19 compatible ✔)
db.version(1).stores({
  sessions:         '&id, [sourceKind+sourceKey], updatedAt, lastOpenedAt',
  segments:         '[sessionId+idx], [sessionId+start], *lemmaKeys',
  dictEntries:      '&key, *forms, fetchedAt',
  savedWords:       '&id, &key, status, updatedAt',
  notes:            '&id, [sessionId+segIdx], updatedAt',
  readingOverrides: '&id, [surface+lemma], scope',
  media:            '&sessionId',  // Phase 3 opt-in OPFS handle metadata
  meta:             '&key',
})
```

- **Local-first ingest transaction:** Web Worker receives `RawTranscriptPayload` → tokenizes cues via `lindera-wasm` (or Tori `kuromoji`) → builds `GrammarChunk[]` + `DeconjugationStep[]` (verified by Tori `conjugate()`) → collects unique `DictRef`s → batch-fetches Tori's sharded JMdict/Vi entries grouped by shard (minimizing HTTP requests) → writes `session` + `segments` + pinned `dictEntries` in **one Dexie transaction** → requests `navigator.storage.persist()`.
- **Repeat opens & offline clicks:** `sessions.where('[sourceKind+sourceKey]').equals(['youtube', videoId])` hits IndexedDB immediately (**0 bytes on wire**); clicking any chunk reads `dictEntries.get(ref.key)` in < 2 ms offline.
- **Sizing estimate (◇):** ~1.4 KB/segment → ~1.7–2.2 MB for a 1,200-line (60 min) video; 100 videos ≈ 200 MB. Measured in acceptance test `A1.8`.

---

## 5. Minimalist, Keyboard-First Shadowing UI & Playback Sync Design

### 5.1 Clean Dual-Pane Layout

Stripped down to zero visual noise, honoring Tori's strict monochrome aesthetic (`radius: 0`, no shadows, `lang="ja"`, `L()` bilingual labels):

```text
┌────────────────────────────────────────────────────────┬───────────────────────────────────────┐
│  LEFT PANE — FOCUS STAGE (~60% desktop / top mobile)   │  RIGHT PANE — TRANSCRIPT RAIL (~40%)  │
│                                                        │  [Search] [Follow] [Furigana] [Blur]  │
│  ┌──────────────────────────────────────────────────┐  ├───────────────────────────────────────┤
│  │        YouTube IFrame / HTML5 <video>            │  │ 00:10  今日はいい天気ですね。          │
│  └──────────────────────────────────────────────────┘  │        Hôm nay thời tiết đẹp nhỉ.     │
│                                                        │ ───────────────────────────────────── │
│  [◄] [▶/❚❚] [►]  [⟳ Loop: Off] [⏸ Shadow]  [1.0×]    │ ▶ 00:12 食べられなかった。     [ACTIVE]│
│  [Offset: 0ms]   [VI: Visible / Blurred]               │        Đã không thể ăn.               │
│  ────────────────────────────────────────────────────  │ ───────────────────────────────────── │
│  ACTIVE SENTENCE STAGE (large, centered, clickable)    │ 00:15  また明日会いましょう。          │
│     た                                                 │        Hẹn gặp lại ngày mai nhé.      │
│    食べられなかった。                                   │                                       │
│    ═══════════════  (subtle POS underline)             │  (Virtualized rail; click timestamp   │
│    [Blurred until hover/V]  Đã không thể ăn.           │   to seek; click word to inspect)     │
│                                                        │                                       │
│    ┌─ Inline Token Popover (zero-network, Dexie) ───┐  │                                       │
│    │ 食べる [たべる] · Verb · N5                    │  │                                       │
│    │ 食べられなかった → 食べられない → 食べる       │  │                                       │
│    │ 1. ăn (to eat)  [Save Word] [Fix Reading]      │  │                                       │
│    └────────────────────────────────────────────────┘  │                                       │
└────────────────────────────────────────────────────────┴───────────────────────────────────────┘
```

- **Zero-rerender visual toggles:** `Furigana` (`G`), `Blur Translation` (`V`), and `POS Underlines` flip CSS `data-*` attributes on the player container (identical to Tori's `QuizDisplayToggles` pattern ✔) — toggling never re-renders ruby DOM trees.
- **Inline token inspector popover:** clicking any chunk in either the Active Sentence Stage or the Transcript Rail opens an anchored popover (or Tori's `WordSummaryDialog` on mobile) directly from Dexie `dictEntries` in < 2 ms, optionally auto-pausing playback while open and resuming on `Esc`/close.

### 5.2 Single-Key Shadowing Shortcuts

Active whenever focus is not in an input/textarea or modal dialog (discoverable via `?` cheat-sheet overlay):

| Key | Action | Behavior |
|---|---|---|
| `Space` | Play / Pause | Toggles playback (also resumes from shadow-pause). |
| `A` / `←` | Previous line | Seeks to `segments[active - 1].start`. |
| `D` / `→` | Next line | Seeks to `segments[active + 1].start`. |
| `R` | Replay active line | Immediately seeks back to `segments[active].start`. |
| `S` (or `B`) | Loop active line (A-B) | Toggles single-line A-B repeat (`ARMED` ↔ `OFF`) on the active segment. |
| `P` | Shadow auto-pause | Pauses automatically at the end of every line for learner repetition (`Space` continues). |
| `V` | Blur / unblur Vietnamese | Toggles `data-blur-vi` CSS blur (peek on hover, reveal with `V`). |
| `G` | Toggle furigana | Toggles `data-hide-ruby` CSS attribute with zero React re-render. |
| `I` | Inline token inspector | Opens/steps the inline grammar & dictionary popover across chunks in the active line (`Tab` / `Shift+Tab` steps tokens, `Esc` closes). |
| `F` | Follow playback | Re-engages transcript rail auto-scroll after manual scrolling. |
| `,` / `.` | Playback speed | Steps playback rate (`0.5 / 0.75 / 0.85 / 1.0 / 1.25 / 1.5`). |
| `[` / `]` | Nudge subtitle offset | Adjusts `userOffsetMs` by −50 ms / +50 ms (persisted to Dexie). |

### 5.3 Playback Sync Engine (Clean-Room `asbplayer` Architecture)

Borrowed conceptually from `asbplayer`'s `AnimationFrameTimingDriver` and `AutoPauseController` (clean-room MIT implementation in `src/lib/shadow/player/`):

1. **Unified `MediaController` interface** (`youtube-adapter.ts` & `html5-adapter.ts`):
   - **HTML5 `<video>`:** driven by `video.requestVideoFrameCallback` reading `metadata.mediaTime` (exact frame presentation time ✔ MDN; falls back to `rAF` + `video.currentTime`).
   - **HTML5 `<audio>`:** driven by `requestAnimationFrame` + `timeupdate`/`seeked`/`pause`/`ended` listeners.
   - **YouTube IFrame API:** `player.getCurrentTime()` updates only on cross-origin postMessage snapshots (~200–250 ms ◇). A **hybrid `rAF` + dead-reckoning clock** anchors `{ anchorMediaSec, anchorPerfMs, rate }` whenever `getCurrentTime()` changes or `onStateChange`/`onPlaybackRateChange` fires, smoothly extrapolating `t = anchorMediaSec + ((performance.now() - anchorPerfMs) / 1000) * rate` between snapshots. If a fresh sample diverges by `> 120 ms` (seek, buffer stall, ad), snap immediately; freeze extrapolation whenever `state !== PLAYING`.
   - Effective lookup time: `effectiveSec = Math.max(0, rawClockSec + session.userOffsetMs / 1000)`.

2. **O(log N) Binary-Search `CueIndex` (`cue-index.ts`):**
   - Built once in memory on session load (`Float64Array` of sorted `starts`, `activeEnds`, and `maxEndPrefix` for rare overlapping cues).
   - **O(1) hot path:** checks whether `t` is still inside `lastIdx` or just crossed into `lastIdx + 1` before running upper-bound binary search.
   - **Word/token karaoke lookup (Phase 2/3):** upper-bound binary search inside the active segment's 5–25 tokens when `segment.timing !== 'line'`.

3. **Zero Per-Tick React Re-Renders:**
   - Transcript rail uses windowing/virtualization for sessions > 300 lines.
   - `useSyncExternalStore` notifies React **only when `activeSegIdx` changes** (~every 2–5 s).
   - Word-level karaoke highlighting updates **imperatively** by toggling `data-active="true"` + `--word-progress` CSS custom property on the active token `<span>` ref — **0 React reconciliations/sec** inside a line.
   - Auto-scroll uses instant `scrollIntoView({ block: 'center', behavior: 'instant' })` (Tori CSS-only motion rule) and yields immediately if the user manually scrolls the rail, showing a compact **"Follow Playback"** pill.

4. **A-B Loop & Shadow Auto-Pause State Machine (`loop-machine.ts`):**

```mermaid
stateDiagram-v2
  [*] --> OFF
  OFF --> ARMED: S (loop active line)
  ARMED --> SEEK_LOCKED: t >= B - leadSec
  ARMED --> SHADOW_PAUSE: shadowPause && t >= B - leadSec
  ARMED --> OFF: manualSeekOutside([A-0.5, B+0.5]) / S
  SHADOW_PAUSE --> SEEK_LOCKED: R (replay) / gapTimerElapsed (if loop)
  SHADOW_PAUSE --> ARMED: Space (resume next)
  SEEK_LOCKED --> ARMED: clockSampleIn([A-0.5, B-0.1]) || timeout(600ms)
  SEEK_LOCKED --> OFF: S
```

   - **Anti-oscillation `SEEK_LOCKED` guard:** YouTube `seekTo(A, true)` can snap to an earlier keyframe or report stale `getCurrentTime() >= B` for ~150–300 ms while buffering. Holding `SEEK_LOCKED` until a valid clock sample lands inside `[A - 0.5, B - 0.1]` (or 600 ms elapses) prevents infinite re-seek loops.
   - **Manual-seek escape:** dragging the video scrubber outside `[A - 0.5, B + 0.5]` cleanly disarms the loop instead of yanking the learner backward.

---

## 6. Simplified Phased Implementation Roadmap

### Phase 0 — Lightweight Verification Spikes (0.5–1 day)
Only verify the 4 unknowns that cannot be answered from docs alone:
- **S1 (Browser WASM NLP):** Test `lindera-wasm@7.0.0` + `lindera-unidic-7.0.0.zip` (44.2 MB OPFS) inside a Vite Web Worker against a 100-sentence Tori sample; measure load time, tokenize latency for 1,200 lines, and compare chunk/reading accuracy vs. Tori's existing `kuromoji` + `parse-sentence.ts`.
- **S2 (YouTube captions from VM 101):** Test `youtube-transcript-api` → `yt-dlp` on 20 Japanese YouTube videos from the home IP; verify if `deno` (`yt-dlp-ejs`) is required for `--write-subs` / `-x` audio extraction and tune the quality-gate threshold.
- **S3 (Drop-in ASR on RTX 4060):** Spin up stock `onerahmet/openai-whisper-asr-webservice:latest-gpu` (`ASR_ENGINE=whisperx`, `ASR_MODEL=large-v3`) vs. `ghcr.io/speaches-ai/speaches:latest-cuda-12.6.3` on 5 Japanese clips; verify `/v1/audio/transcriptions` JSON shape, Japanese word-timing accuracy, and VRAM auto-unload via `MODEL_IDLE_TIMEOUT`.
- **S4 (Vietnamese MT check):** Benchmark candidate JA→VI translation options against 100 sentences from Tori's `ExampleSentence.vi` (✔ already in repo).

---

### Phase 1 — MVP (YouTube Captions + Browser WASM Grammar + SSE + Dual-Pane Dexie Player)

**Goal:** Paste a YouTube URL (or drop a local `.srt`/`.vtt`) → SSE streams caption fetch → Browser Web Worker tokenizes, builds deconjugation trees, and pins JMdict/Vietnamese definitions into Dexie.js → minimalist keyboard-first dual-pane player works with **zero network calls** for all word clicks, loops, and offline reloads.

#### 1. Docker Services & Caddy (VM 101 — 1 Container)
- **`shadow-api`** (`deploy/shadow/compose.yml`): `python:3.12-slim` image built in GitHub Actions (GHCR), pulled on VM 101 (~100 MB RSS ◇, `mem_limit: 512m`). Contains only `fastapi`, `uvicorn`, `httpx`, `youtube-transcript-api`, `yt-dlp`, `ffmpeg` (+ `deno` if S2 requires). No ML libraries, no UniDic, no database server.
- **Host Caddy (`deploy/Caddyfile`):**
  ```caddy
  handle /shadow-api/* {
    reverse_proxy 127.0.0.1:8080 {
      flush_interval -1
    }
  }
  ```
  Placed *before* the SPA `try_files` handler. Auth via Cloudflare Access JWT validation (or bearer token).

#### 2. FastAPI Endpoints (Phase 1 — ~300 LOC total)
| Endpoint | Purpose |
|---|---|
| `GET /shadow-api/v1/health` | Unauthenticated liveness + `{ version, asrAvailable }` check. |
| `POST /shadow-api/v1/ingest` | Body `{ url, preferManual?, includeVi? }` → validates 11-char `videoId`; returns `200 { cached: true, sessionUrl }` or `202 { jobId, streamUrl }`. Rate-limited; max 3 concurrent tasks. |
| `GET /shadow-api/v1/jobs/{jobId}/events` | **SSE stream** (`text/event-stream`, `X-Accel-Buffering: no`) emitting `fetching_captions` → `translating` → `ready` (or `error`), reconnect-safe via `Last-Event-ID`. |
| `GET /shadow-api/v1/cache/{videoId}` | Gzipped `RawTranscriptPayload` with `ETag` / `304`. |

#### 3. Frontend Modules (Tori SPA)
- **Packages:** Phase 1a adds only `bun add dexie dexie-react-hooks` (uses Tori's already-bundled `kuromoji` + `parse-sentence.ts`); Phase 1b adds `lindera-wasm` (with `"lindera-wasm"` in `vite.config.ts` `optimizeDeps.exclude` ✔ per `lindera-wasm` README) behind an opt-in consent dialog (`nihongo-mono:shadow-unidic`) for 44.2 MB OPFS UniDic.
- **CSP (`scripts/gen-csp.ts`):** add `https://www.youtube.com` `https://s.ytimg.com` to `script-src` (lazy-loaded only on `/shadow/$sessionId`), `https://www.youtube.com` `https://www.youtube-nocookie.com` to `frame-src`. (`'wasm-unsafe-eval'` is already present ✔.)
- **Routes (`src/routes/`):**
  - `shadow.index.tsx` (`/shadow`): Dexie library, "Add YouTube URL" input with live SSE progress stepper, "Import Local Video + Subtitle" (works 100% statically), storage usage badge.
  - `shadow.$sessionId.tsx` (`/shadow/$sessionId`): Minimalist dual-pane player + keyboard shortcut handler.
- **Core library (`src/lib/shadow/`):**
  - `types.ts`, `db.ts` (Dexie v1), `sse-client.ts` (SSE ingest stream with reconnect), `sub-parser.ts` (`.srt`/`.vtt`), `nlp-worker.ts` (Web Worker wrapping `lindera-wasm` OPFS UniDic / Tori `kuromoji` + `parse-sentence.ts` + `deconjugate.ts` + `conjugate.ts`), `enrich.ts` (batched Tori JMdict/Vi shard pinning into Dexie), `player/{types,youtube-adapter,cue-index,sync-engine,loop-machine}.ts`.
- **UI components (`src/components/shadow/`):**
  - `FocusStage.tsx` (Left pane: video + transport bar + active sentence stage with `<ruby>`, POS underlines, blur-able VI line, inline token popover), `TranscriptRail.tsx` (Right pane: virtualized synced rail + "Follow Playback" pill), `ShortcutsOverlay.tsx` (`?` cheat-sheet).

#### 4. Phase 1 Acceptance Tests
- **A1.1 (Zero-network local interactivity):** After ingest finishes, set Playwright `setOffline(true)` and reload `/shadow/$sessionId` → clicking 10 different tokens opens grammar/deconjugation + Vietnamese/English definitions with **0 network requests**; toggling furigana (`G`), VI blur (`V`), and reading overrides all work offline.
- **A1.2 (SSE progress UX):** Mocked ingest streams `fetching_captions` → `translating` → `ready` → client Worker `analyzing_grammar` → player opens smoothly with zero polling requests.
- **A1.3 (Unit — Sync, Loop & Chunker):** `cue-index.test.ts`, `loop-machine.test.ts` (seek-lock anti-oscillation, manual-seek escape), and `chunker.test.ts` pass in `bun run test`.
- **A1.4 (Keyboard-first shadowing):** Playwright (run under `node` against `vite preview --port 4173`) verifies `Space`, `A`/`D`, `R`, `S` (A-B loop), `P` (shadow pause), `V` (blur), `G` (furigana), `I` (token inspector), zero `pageerror`/console/CSP errors.
- **A1.5 (Responsive & Typography):** Zero horizontal overflow at `390px` and `640–900px` with all 3 Tori font-size keys at `"xxlarge"`; EN/VI `L()` bilingual check passes.
- **A1.6 (Main-thread perf):** 4× CPU throttle playback over a 1,000-line transcript triggers **0 long tasks > 50 ms** after mount; Web Worker tokenization never blocks typing/scrolling.
- **A1.7 (Cold load budget):** Visiting `/` or `/shadow` downloads **0 bytes** of YouTube scripts, WASM dicts, or Tori extended shards until user intent.
- **A1.8 (Storage & shard pinning budget):** Measure real Dexie bytes for a 1,200-line session and CDP `encodedDataLength` during JMdict pinning; confirm **0 bytes** on repeat open.

---

### Phase 2 — Audio Fallback & Word Alignment (Drop-In ASR Container + Batch VI Translation)

**Goal:** Caption-less or low-quality videos automatically extract audio on `shadow-api` (`yt-dlp` + `ffmpeg`) and send it over LAN to a **stock prebuilt OpenAI-compatible ASR container** (`whisper-asr-webservice` with `ASR_ENGINE=whisperx`, or `speaches`) running on the RTX 4060 laptop — streaming progress via SSE and delivering word-level karaoke highlighting + batch Vietnamese translation.

#### 1. Docker Services (Zero Custom ML Containers)
- **Laptop (`deploy/shadow/compose.asr.yml`):** Stock `onerahmet/openai-whisper-asr-webservice:latest-gpu` (`ASR_ENGINE=whisperx`, `ASR_MODEL=large-v3`, `MODEL_IDLE_TIMEOUT=300`) — or swappable `ghcr.io/speaches-ai/speaches:latest-cuda-12.6.3`.
- **VM 101 (`shadow-api`):** Just sets `ASR_BASE_URL=http://192.168.10.37:9000/v1` (plus optional `MT_BASE_URL` for batch JA→VI translation, and optional `ICHIRAN_URL` if running prebuilt `ichiran` on the laptop). No new containers on VM 101!

#### 2. FastAPI Glue Additions (~120 LOC)
- Inside the existing `/shadow-api/v1/ingest` SSE pipeline:
  1. If `forceAsr` or captions fail quality gate → ping `ASR_BASE_URL/health` (1 s timeout). If unreachable, emit SSE `error` with actionable message (`"GPU ASR server offline — start Docker on laptop or upload subtitles"`).
  2. Run `yt-dlp -f "ba/b" -x --audio-format flac --postprocessor-args "ffmpeg:-ar 16000 -ac 1"` to `/tmp/{jobId}.flac` (deleted in `finally:` immediately after ASR returns).
  3. Stream audio to `POST {ASR_BASE_URL}/v1/audio/transcriptions` (`language=ja`, `response_format=verbose_json`, `timestamp_granularities[]=word`) while emitting SSE stage `"transcribing_aligning"`.
  4. Re-split cues cleanly at `。！？`, preserve `words[]` timestamps, run optional batch `MT_BASE_URL` Vietnamese translation (SSE stage `"translating"`), cache gzipped `RawTranscriptPayload`, emit `"ready"`.
- `POST /shadow-api/v1/sessions/{videoId}/upgrade` — triggers `forceAsr: true` or `translateVi: true` and returns a new SSE `streamUrl`.

#### 3. Frontend Additions
- `UpgradeMenu.tsx`: shows live GPU ASR availability badge (from `/health`), **"Transcribe & Align (WhisperX)"** button, and Vietnamese translation provenance badge (`Official` / `Auto-Translated` / `Machine Translated`).
- `FocusStage.tsx` & `TranscriptRail.tsx`: imperative word-level karaoke highlighting (`data-active` + `--word-progress` CSS var) whenever `segment.timing === 'word'`; Shift+Click any word seeks to `token.t[0]`.
- `translate-fallback.ts`: per-line on-demand fallback to Tori's existing `src/lib/data/translate.ts` (`gtx` → `MyMemory`) for any untranslated line.

#### 4. Phase 2 Acceptance Tests
- **A2.1 (Drop-in ASR swap):** Same `shadow-api` code passes end-to-end against both `whisper-asr-webservice` (`ASR_ENGINE=whisperx`) and `speaches` by changing only `ASR_BASE_URL` in `.env`.
- **A2.2 (Word-level karaoke & perf):** Caption-less Japanese video produces word-aligned cues; 4× CPU throttle Playwright playback shows imperative word highlight with **0 React re-renders/sec** inside active segments.
- **A2.3 (Laptop offline resilience):** Stopping the laptop ASR container produces a clean SSE status message within 2 s (no hung requests); cached sessions and caption-based YouTube videos continue working 24/7.
- **A2.4 (Ephemeral audio hygiene):** `/tmp/{jobId}.flac` is removed on both success and error paths; VM 101 disk usage stays bounded.

---

### Phase 3 — Local Media, Subtitle Re-Sync & Vocabulary Mining

**Goal:** Drop local `.mp4`/`.mkv`/`.webm`/`.mp3` + `.srt`/`.vtt`/`.ass` files with HTML5 `requestVideoFrameCallback` sync, optional opt-in OPFS offline media caching, drop-in `ffsubsync` (and optional `alass`) subtitle re-sync, and saved-word export.

#### 1. Docker Services & Client Engines
- **Preferred (Zero VM load):** Use `ffsubsync`'s own in-browser `ffmpeg.wasm` mode or drop-in **`ghcr.io/smacke/ffsubsync:latest`** on-demand (or `pip install ffsubsync` inside `shadow-api` for small audio uploads ≤ 100 MB).
- **Optional split-handling:** Static `alass-cli` (`v2.0.0`, GPL-3.0, invoked strictly as an external CLI subprocess) behind `ENABLE_ALASS=true` for anime/drama files with ad-break cuts.

#### 2. FastAPI Endpoints (Phase 3 additions)
- `POST /shadow-api/v1/sync` — multipart `(subtitle_file, reference_audio_or_subtitle, engine: 'ffsubsync' | 'alass')` → SSE progress → returns synced cues + `{ offsetMs, scale?, splits? }`.
- `POST /shadow-api/v1/transcribe-local` — accepts extracted mono audio from a local media file and forwards directly to `ASR_BASE_URL` (same SSE flow as Phase 2).

#### 3. Frontend Additions
- `player/html5-adapter.ts` (`requestVideoFrameCallback` + `mediaTime`), `local-media.ts` (SHA-256 first-1-MiB fingerprint matching + opt-in OPFS offline copy + one-click eviction), `SyncDialog.tsx` (manual offset slider + auto-sync button), `SavedWordsPanel.tsx` (Dexie `savedWords` review + clip replay + Anki TSV export with confirmation dialog per Tori decision 71).

#### 4. Phase 3 Acceptance Tests
- **A3.1 (100% static local mode):** With `shadow-api` completely stopped, drop local `.mp4` + `.srt` → Web Worker WASM tokenizes and pins JMdict entries → syncs via `rVFC` within ≤ 50 ms → opt-in OPFS reload works offline.
- **A3.2 (Auto re-sync):** +3.4 s shifted `.srt` realigns within ≤ 150 ms via `ffsubsync`; split-cut fixture realigns within ≤ 250 ms via optional `alass`.
- **A3.3 (Tori Definition of Done):** `bun run test`, `bun run lint`, `bun run build` green; Playwright (`node`) verified at 390 px & 640–900 px + `xxlarge`; docs updated in the same commit (`docs/architecture.md`, `docs/data-pipeline.md`, `docs/development.md`, `docs/decisions-and-caveats.md` `#88+`, `README.md`, `docs/README.md`).

---

## 7. Risks, Bottlenecks & Mitigations

| Risk / Bottleneck | Impact | Mitigation |
|---|---|---|
| **YouTube bot-detection, PO Tokens & `yt-dlp` churn** (`yt-dlp` removed `web` default client 2026-11-23 ✔; `ytapi` raises `PoTokenRequired` and cookie auth is broken ✔) | Caption or audio fetch fails with `403` / `IpBlocked`. | 1. VM 101 runs on home residential IP (avoids cloud IP blocks); enforce concurrency = 1 + jitter.<br>2. Chain `youtube-transcript-api` → `yt-dlp` (with configurable `player_client` & `deno` if S2 confirms required).<br>3. Optional read-only burner `cookies.txt` mount + weekly scheduled GHCR rebuild pinning latest `yt-dlp`.<br>4. Manual `.srt`/`.vtt` upload always works client-side. |
| **Drop-in ASR availability & 7.77 GiB VRAM ceiling** (laptop sleeps; WhisperX + wav2vec2 can peak near 7–8 GB) | Audio fallback unavailable when laptop sleeps or OOMs on very long videos. | 1. Fast 1 s health probe on `ASR_BASE_URL` gives instant honest UX (`GPU server offline`).<br>2. `whisper-asr-webservice` sets `MODEL_IDLE_TIMEOUT=300` so VRAM frees automatically when not studying.<br>3. Cap single ASR upload duration (chunk audio > 30 min via `ffmpeg -f segment` in `shadow-api` before calling `/v1/audio/transcriptions`).<br>4. `speaches:latest-cpu` works as a drop-in swap if a CPU-only box is ever preferred. |
| **Japanese homographs, UniDic 2.1.2 vs 3.1.0 & spoken contractions** (`頃` ころ/けい, `屋` や/おく, `〜てる`, `〜ちゃう`, WhisperX OOV kanji 0.44% ✔) | Wrong furigana or dictionary entry; missing timing on digits/rare kanji. | 1. Port Tori's reading-consistent JMdict ranking + **"Could Also Be"** alternates (up to 4 candidates) into `enrich.ts`.<br>2. Reversible `readingOverrides` table in Dexie (`[surface+lemma]`, session or global scope).<br>3. Chunk colloquial contractions (`ちゃう`→`てしまう`, `てる`→`ている`) and verify chains via Tori `conjugate()`.<br>4. Linearly interpolate timings for OOV chars/digits (`timing: 'interpolated'`).<br>5. Escape hatch: optional laptop `ichiran` container behind `ICHIRAN_URL`. |
| **VM 101 16 GB disk & Browser IndexedDB/OPFS storage bloat** | VM disk fills up or browser evicts saved transcripts/notes. | 1. VM 101 holds **only** `shadow-api` (~350 MB image ◇) + 500 MB LRU JSON cache; all GB-scale models (`whisperx`, `speaches`, optional `ichiran`) stay on the laptop (458 GB free ✔).<br>2. Ephemeral audio in `/tmp` tmpfs (256 MB) deleted immediately after ASR.<br>3. Browser calls `navigator.storage.persist()`, surfaces `storage.estimate()` in Settings, keeps OPFS media opt-in, and supports JSON export of notes + saved words. |
| **Tori invariants: Monochrome UI, CSP, Ruby jank, SSE proxy buffering** | Violates `AGENTS.md` / decision 79 or causes lag/broken streams. | 1. Strict monochrome POS underlines locked via existing `.parser-underline` (`--pos-style` / `--pos-width`: solid / dotted / dashed / double, zero chroma).<br>2. Keep `scripts/gen-csp.ts` in lockstep (`'wasm-unsafe-eval'` already present; add YT origins only).<br>3. Virtualized rail + discrete `activeSegIdx` store + imperative `data-active` karaoke attribute.<br>4. Caddy `flush_interval -1` + FastAPI `X-Accel-Buffering: no` for real-time SSE through Cloudflare/nginx. |
