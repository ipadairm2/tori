import {
  lazy,
  startTransition,
  Suspense,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { createFileRoute } from '@tanstack/react-router'
import {
  ChevronDown,
  HardDriveDownload,
  ScanText,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
} from 'lucide-react'
import { Tooltip as TooltipPrimitive } from 'radix-ui'
import { WordSummaryDialog } from '@/components/parser/WordSummary'
import { TranslationSection, useTranslation } from '@/components/parser/TranslationSection'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { CopyButton } from '@/components/ui/copy-button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { JaText } from '@/components/ui/ja-text'
import { SegmentedTab, SegmentedTabs } from '@/components/ui/segmented-tabs'
import { Furigana } from '@/components/verbs/Furigana'
import { LevelBadge } from '@/components/verbs/VerbBadges'
import { PosBadge } from '@/components/vocab/PosBadge'
import { findVerbRowsBySurface, findVocabRowsBySurface } from '@/lib/data/ext-search'
import {
  loadVerbExtIndex,
  loadVerbLevels,
  loadVocabExtIndex,
  loadVocabLevels,
} from '@/lib/data/loader'
import { loadTokenizer, tokenizerReady } from '@/lib/data/kuromoji'
import { destroyOcrIfLoaded } from '@/lib/ocr/handle'
import { ocrOutcome, type OcrOutcome } from '@/lib/ocr/postprocess'
import {
  MAX_EN_SENTENCE_LEN,
  MAX_SENTENCE_LEN,
  buildParserDicts,
  collectUnlinkedSurfaces,
  hasJapaneseScript,
  linkBeyondWords,
  parseSentence,
  segmentMixedSentence,
  stripNonEnglish,
  stripJapaneseInput,
  tokensToSegments,
  uniqueWords,
  type ParsedSegment,
  type ParsedWord,
  type ParserDicts,
  type PosKey,
  type TokenInfo,
} from '@/lib/data/parse-sentence'
import { translateToJapanese } from '@/lib/data/translate'
import { L } from '@/lib/lang'
import { getGloss } from '@/lib/tori/gloss'
import type { VocabEntry } from '@/lib/data/types'
import { cn } from '@/lib/utils'

const MAX_LEN = MAX_SENTENCE_LEN
const EN_MAX_LEN = MAX_EN_SENTENCE_LEN
/**
 * The textarea may exceed the parse cap — a whole OCR dump (or long paste)
 * lands intact and gets edited down, with Break Down blocked until it fits —
 * but never this ceiling, which protects the auto-grow box. The committed
 * ?q=/?en= params stay capped at MAX_LEN/EN_MAX_LEN via validateSearch.
 */
const EDIT_CEILING = 2000
const SMART_KEY = 'nihongo-mono:parser-smart'
/** pre-rename key ("Accurate Parsing") — still read so early opt-ins stick */
const LEGACY_SMART_KEY = 'nihongo-mono:parser-accurate'
/** sticky Scan Image opt-in — non-null means the download was announced once */
const OCR_KEY = 'nihongo-mono:parser-ocr'

// the OCR panel (and with it tesseract-wasm) loads only when rendered —
// users who never scan an image download none of it
const OcrPanel = lazy(() => import('@/components/parser/OcrPanel'))

/** Scan Image needs wasm + workers; anything this old hides the feature. */
const OCR_SUPPORTED =
  typeof WebAssembly !== 'undefined' && typeof Worker !== 'undefined'

interface ParserSearch {
  /** JP→EN sentence (the palette's "Break Down as Sentence" hand-off) */
  q?: string
  /** EN→JP mode's English input — fully independent of q */
  en?: string
  /** active direction tab; absent = the default JP→EN */
  dir?: 'en'
}

export const Route = createFileRoute('/parser')({
  validateSearch: (search: Record<string, unknown>): ParserSearch => {
    const q =
      typeof search.q === 'string' ? stripJapaneseInput(search.q).slice(0, MAX_LEN) : ''
    const en =
      typeof search.en === 'string'
        ? stripNonEnglish(search.en).trim().slice(0, EN_MAX_LEN)
        : ''
    const out: ParserSearch = {}
    if (q && hasJapaneseScript(q)) out.q = q
    if (en) out.en = en
    if (search.dir === 'en') out.dir = 'en'
    return out
  },
  component: ParserPage,
})

const HAS_KANJI = /[㐀-䶿一-鿿]/u

/**
 * Underline style and shade per POS bucket, carried as a custom property so the same
 * value drives text-decoration-color normally AND border-bottom-color when
 * the flex-stack ruby is active (non-default furigana size) — decorations
 * can't propagate into that atomic inline box, so `.parser-underline` in
 * index.css redraws the line as a border. Second map: faded not-in-JLPT tint.
 */
const POS_DECOR: Record<PosKey, string> = {
  verb: '[--pos-line:color-mix(in_oklab,var(--color-foreground)_100%,transparent)] decoration-solid [--pos-style:solid]',
  noun: '[--pos-line:color-mix(in_oklab,var(--color-foreground)_100%,transparent)] decoration-dotted [--pos-style:dotted]',
  adjective: '[--pos-line:color-mix(in_oklab,var(--color-foreground)_100%,transparent)] decoration-dashed [--pos-style:dashed]',
  adverb: '[--pos-line:color-mix(in_oklab,var(--color-foreground)_100%,transparent)] decoration-double [--pos-style:double] [--pos-width:3px]',
  particle: '[--pos-line:color-mix(in_oklab,var(--color-muted-foreground)_50%,transparent)] decoration-dotted',
  other: '[--pos-line:color-mix(in_oklab,var(--color-muted-foreground)_50%,transparent)] decoration-dotted',
}
const POS_DECOR_FADED: Record<PosKey, string> = {
  verb: '[--pos-line:color-mix(in_oklab,var(--color-foreground)_35%,transparent)] decoration-solid [--pos-style:solid]',
  noun: '[--pos-line:color-mix(in_oklab,var(--color-foreground)_35%,transparent)] decoration-dotted [--pos-style:dotted]',
  adjective: '[--pos-line:color-mix(in_oklab,var(--color-foreground)_35%,transparent)] decoration-dashed [--pos-style:dashed]',
  adverb: '[--pos-line:color-mix(in_oklab,var(--color-foreground)_35%,transparent)] decoration-double [--pos-style:double] [--pos-width:3px]',
  particle: '',
  other: '',
}

const UNDERLINE = 'parser-underline underline decoration-(--pos-line) underline-offset-4'

const LEGEND: { key: PosKey; label: string; swatch: string }[] = [
  { key: 'verb', label: L('Verb', 'Động từ'), swatch: 'border-solid' },
  { key: 'noun', label: L('Noun', 'Danh từ'), swatch: 'border-dotted' },
  { key: 'adjective', label: L('Adjective', 'Tính từ'), swatch: 'border-dashed' },
  { key: 'adverb', label: L('Adverb', 'Trạng từ'), swatch: 'border-double !border-b-[3px]' },
]

function wordPosKey(word: ParsedWord): PosKey {
  if (word.isVerb) return 'verb'
  const pos = (word.entry as VocabEntry).pos
  if (pos === 'adj-i' || pos === 'adj-na') return 'adjective'
  if (pos === 'adverb') return 'adverb'
  if (pos === 'noun') return 'noun'
  if (pos === 'particle' || pos === 'conjunction') return 'particle'
  return 'other'
}

/** Surface text, with whole-word ruby when kuromoji supplied a reading. */
function SegText({ text, token }: { text: string; token?: TokenInfo }) {
  if (token?.reading && token.reading !== text && HAS_KANJI.test(text)) {
    return (
      <ruby>
        {text}
        <rt>{token.reading}</rt>
      </ruby>
    )
  }
  return <>{text}</>
}

function TooltipShell({
  trigger,
  children,
}: {
  trigger: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <TooltipPrimitive.Root>
      <TooltipPrimitive.Trigger asChild>{trigger}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          sideOffset={6}
          className="z-50 max-w-72 origin-(--radix-tooltip-content-transform-origin) rounded-md border bg-background p-3 text-sm shadow-md duration-100 ease-snap data-[state=delayed-open]:animate-in data-[state=delayed-open]:fade-in-0 data-[state=delayed-open]:zoom-in-95"
        >
          {children}
          <TooltipPrimitive.Arrow className="fill-border" />
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  )
}

/** Display-only sentence context: visible and explained, never analyzed. */
function LatinSpan({ text }: { text: string }) {
  return (
    <TooltipShell
      trigger={
        <span
          data-literal="latin"
          tabIndex={0}
          aria-label={L(
            `${text}. Latin characters, not analyzed`,
            `${text}. Ký tự Latin, không phân tích`,
          )}
          className="cursor-help rounded-sm text-muted-foreground transition-colors duration-100 hover:bg-muted focus-visible:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          {text}
        </span>
      }
    >
      <p className="font-medium">{L('Latin characters', 'Ký tự Latin')}</p>
      <p className="mt-1 text-xs text-muted-foreground">
        {L(
          'Shown for sentence context only — not analyzed or included in Words Found.',
          'Chỉ hiển thị để giữ ngữ cảnh câu, không phân tích và không tính vào Từ tìm được.',
        )}
      </p>
    </TooltipShell>
  )
}

/** A JLPT-linked word: POS-colored underline, hover tooltip, click → summary popup. */
function WordSpan({
  word,
  token,
  onSelect,
}: {
  word: ParsedWord
  token?: TokenInfo
  onSelect: (word: ParsedWord) => void
}) {
  return (
    <TooltipShell
      trigger={
        <button
          type="button"
          lang="ja"
          onClick={() => onSelect(word)}
          className={cn(
            'rounded-sm transition-colors duration-100 hover:bg-primary/15 focus-visible:bg-primary/15',
            UNDERLINE,
            POS_DECOR[wordPosKey(word)],
          )}
        >
          <SegText text={word.surface} token={token} />
        </button>
      }
    >
      <div className="flex items-baseline gap-2" lang="ja">
        <span className="font-medium">{word.entry.kanji}</span>
        {word.entry.kana !== word.entry.kanji && (
          <span className="text-xs text-muted-foreground">{word.entry.kana}</span>
        )}
      </div>
      {word.formLabel && (
        <p className="mt-1 text-xs text-primary">
          {L(
            <>
              {word.formLabel === 'Conjugated' ? 'Conjugated form' : word.formLabel} of{' '}
              <span lang="ja">{word.entry.kanji}</span>
            </>,
            <>
              {word.formLabel === 'Conjugated' ? 'Dạng đã chia' : word.formLabel} của{' '}
              <span lang="ja">{word.entry.kanji}</span>
            </>,
          )}
        </p>
      )}
      <p className="mt-1 text-xs text-muted-foreground">
        {word.entry.gloss.slice(0, 2).join('; ')}
      </p>
      <div className="mt-1.5 flex items-center gap-1.5">
        {word.counterUse && (
          <Badge variant="outline" className="px-1.5 font-normal text-primary">
            {L('Counter here', 'Dùng làm lượng từ')}
          </Badge>
        )}
        {word.isVerb ? (
          <Badge variant="outline" className="px-1.5 font-normal text-muted-foreground">
            {L('Verb', 'Động từ')}
          </Badge>
        ) : (
          <PosBadge pos={(word.entry as VocabEntry).pos} />
        )}
        <LevelBadge level={word.entry.jlpt} />
      </div>
    </TooltipShell>
  )
}

/** A token kuromoji analyzed but no JLPT entry covers — info, no link. */
function TokenSpan({ text, token }: { text: string; token: TokenInfo }) {
  const contentWord = ['verb', 'noun', 'adjective', 'adverb'].includes(token.pos)
  return (
    <TooltipShell
      trigger={
        <span
          lang="ja"
          className={cn(
            'rounded-sm transition-colors duration-100 hover:bg-muted',
            contentWord
              ? cn(UNDERLINE, POS_DECOR_FADED[token.pos])
              : 'text-muted-foreground',
          )}
        >
          <SegText text={text} token={token} />
        </span>
      }
    >
      <div className="flex items-baseline gap-2" lang="ja">
        <span className="font-medium">{text}</span>
        {token.reading && token.reading !== text && (
          <span className="text-xs text-muted-foreground">{token.reading}</span>
        )}
      </div>
      {token.baseForm && (
        <p className="mt-1 text-xs text-muted-foreground">
          {L(
            <>
              Dictionary form: <span lang="ja">{token.baseForm}</span>
            </>,
            <>
              Dạng từ điển: <span lang="ja">{token.baseForm}</span>
            </>,
          )}
        </p>
      )}
      <div className="mt-1.5 flex items-center gap-1.5">
        <Badge variant="outline" className="px-1.5 font-normal text-muted-foreground">
          {token.posLabel}
        </Badge>
        {contentWord && (
          <span className="text-xs text-muted-foreground">
            {L('no dictionary entry', 'không có trong từ điển')}
          </span>
        )}
      </div>
    </TooltipShell>
  )
}

/**
 * The full breakdown pipeline for one Japanese sentence: greedy parse, or
 * (smart mode) kuromoji segmentation plus the async Beyond pass. Extracted
 * so the JP→EN and EN→JP tabs each own an instance — their results live
 * side by side and switching tabs never recomputes or resets either.
 */
function useBreakdown(input: string | undefined, smart: boolean, dicts: ParserDicts | null) {
  const [result, setResultNow] = useState<{
    segments: ParsedSegment[]
    engine: 'accurate' | 'basic'
  } | null>(null)
  // committing the breakdown renders dozens of ruby+tooltip spans in one go —
  // as a transition React time-slices that work instead of blocking the main
  // thread in a single long task (measured: a 4×-throttled re-parse commit
  // was the page's only >50 ms task)
  const setResult = (r: { segments: ParsedSegment[]; engine: 'accurate' | 'basic' }) =>
    startTransition(() => setResultNow(r))
  const [download, setDownload] = useState<{ done: number; total: number } | null>(null)
  const [analyzerFailed, setAnalyzerFailed] = useState(false)
  const [extLoading, setExtLoading] = useState(false)
  // Keep the complete mixed sentence for rendering. segmentMixedSentence
  // withholds Latin runs from either engine and reinserts them as literals.
  const sentence = (input ?? '').trim()

  useEffect(() => {
    if (!sentence) {
      setResultNow(null)
      setDownload(null)
      setAnalyzerFailed(false)
      setExtLoading(false)
      return
    }
    if (!dicts) return
    let alive = true
    if (!smart) {
      setResult({ segments: parseSentence(sentence, dicts), engine: 'basic' })
      return
    }
    if (!tokenizerReady()) setDownload({ done: 0, total: 12 })
    loadTokenizer((done, total) => {
      if (alive) setDownload({ done, total })
    })
      .then((tokenizer) => {
        if (!alive) return
        setDownload(null)
        setAnalyzerFailed(false)
        const segments = segmentMixedSentence(sentence, (chunk) =>
          tokensToSegments(tokenizer.tokenize(chunk), dicts),
        )
        setResult({ segments, engine: 'accurate' })
        // second pass: content words the JLPT maps missed get looked up in
        // the extended indexes and linked as "Beyond" entries
        const { verbs, words, readings, counters, kanaNative } =
          collectUnlinkedSurfaces(segments)
        if (verbs.size + words.size === 0) return
        setExtLoading(true)
        // only fetch the index that actually has misses — the vocab index
        // alone is ~5.5 MB, the verb one ~0.6 MB
        Promise.all([
          verbs.size > 0 ? loadVerbExtIndex() : Promise.resolve([]),
          words.size > 0 ? loadVocabExtIndex() : Promise.resolve([]),
        ])
          .then(([verbRows, vocabRows]) => {
            if (!alive) return
            const verbHits = findVerbRowsBySurface(verbRows, verbs)
            const vocabHits = findVocabRowsBySurface(vocabRows, words, readings, {
              counters,
              kanaNative,
            })
            if (verbHits.size + vocabHits.entries.size > 0) {
              setResult({
                segments: linkBeyondWords(
                  segments,
                  verbHits,
                  vocabHits.entries,
                  vocabHits.alternates,
                ),
                engine: 'accurate',
              })
            }
          })
          .catch(() => {}) // no Beyond links is a degraded state, not an error
          .finally(() => {
            if (alive) setExtLoading(false)
          })
      })
      .catch(() => {
        if (!alive) return
        setDownload(null)
        setAnalyzerFailed(true)
        setResult({ segments: parseSentence(sentence, dicts), engine: 'basic' })
      })
    return () => {
      alive = false
    }
  }, [sentence, dicts, smart])

  return { result, download, analyzerFailed, extLoading }
}

type EnToJaState =
  | { status: 'loading' }
  | {
      status: 'done'
      ja: string
      provider: 'google' | 'mymemory'
      /** the generated Japanese exceeded the parser cap and was trimmed */
      truncated: boolean
    }
  | { status: 'error' }

/**
 * The EN→JP mode's first step: machine-translate the committed English into
 * Japanese (cached per sentence). The cleaned result is what the breakdown
 * pipeline receives.
 */
function useEnToJa(sentence: string | undefined, attempt = 0): EnToJaState | null {
  const [state, setState] = useState<EnToJaState | null>(null)
  useEffect(() => {
    if (!sentence) {
      setState(null)
      return
    }
    let alive = true
    setState({ status: 'loading' })
    translateToJapanese(sentence)
      .then((t) => {
        if (!alive) return
        // Generated Japanese can legitimately retain a Roman brand/name.
        // Display that complete translation; useBreakdown keeps Latin as
        // display-only literals while withholding it from either engine.
        const clean = stripJapaneseInput(t.text)
        const ja = clean.slice(0, MAX_LEN)
        if (!hasJapaneseScript(ja)) setState({ status: 'error' })
        else {
          setState({ status: 'done', ja, provider: t.provider, truncated: clean.length > MAX_LEN })
        }
      })
      .catch(() => {
        if (alive) setState({ status: 'error' })
      })
    return () => {
      alive = false
    }
    // `attempt` re-fires the fetch after an outage — the sentence alone
    // can't when the user re-commits identical text
  }, [sentence, attempt])
  return state
}

function ParserPage() {
  const { q, en, dir: dirParam } = Route.useSearch()
  const dir: 'ja' | 'en' = dirParam ?? 'ja'
  const navigate = Route.useNavigate()

  const [dicts, setDicts] = useState<ParserDicts | null>(null)
  // the JLPT dictionary (~1.9 MB over ten files) loads on intent — first
  // touch of the textarea, or a ?q=/?en= deep link — not on page view, so
  // just reading the page costs nothing
  const [dictsWanted, setDictsWanted] = useState(() => !!q || !!en)
  useEffect(() => {
    if (q || en) setDictsWanted(true)
  }, [q, en])
  useEffect(() => {
    if (!dictsWanted) return
    let alive = true
    Promise.all([loadVerbLevels([5, 4, 3, 2, 1]), loadVocabLevels([5, 4, 3, 2, 1])])
      .then(([verbs, vocab]) => {
        if (alive) setDicts(buildParserDicts(verbs, vocab))
      })
      .catch(() => {
        // a failed load (loader caches self-clear) must not leave the button
        // stuck on "Loading dictionary…" — reset so the next focus retries
        if (alive) setDictsWanted(false)
      })
    return () => {
      alive = false
    }
  }, [dictsWanted])

  // the two direction tabs are fully independent: each keeps its own input
  // text and pipeline state, so switching never resets or transfers anything
  const [text, setText] = useState(q ?? '')
  const [blocked, setBlocked] = useState(false)
  const [enText, setEnText] = useState(en ?? '')
  const [enBlocked, setEnBlocked] = useState(false)
  useEffect(() => {
    if (q) setText(q)
  }, [q])
  useEffect(() => {
    if (en) setEnText(en)
  }, [en])

  // "Smart Parsing" is a sticky opt-in (~17 MB analyzer download) —
  // confirmed once via the dialog, remembered like Include Full Dictionary
  // scan-view state lives up here — the textarea auto-grow effect below
  // needs ocrView as a dependency
  const [ocrView, setOcrView] = useState(false)
  const [ocrMounted, setOcrMounted] = useState(false)
  const [ocrConfirmOpen, setOcrConfirmOpen] = useState(false)
  // keyboard-summoned surfaces don't animate (decision 48)
  const ocrByKeyboard = useRef(false)

  const [smart, setSmart] = useState(
    () => (localStorage.getItem(SMART_KEY) ?? localStorage.getItem(LEGACY_SMART_KEY)) === '1',
  )
  const [confirmOpen, setConfirmOpen] = useState(false)
  // enableSmart can start the analyzer download with no sentence committed —
  // page-level progress for that case; the per-tab hooks track their own
  const [manualDownload, setManualDownload] = useState<{
    done: number
    total: number
  } | null>(null)
  const [manualFailed, setManualFailed] = useState(false)
  const [selectedWord, setSelectedWord] = useState<ParsedWord | null>(null)
  // per-tab retry counters: re-committing IDENTICAL text doesn't change the
  // URL param, so after an outage these are the only way to re-fire the
  // translation effects (bumped by Try Again and by the main button when
  // the current state is an error)
  const [jpAttempt, setJpAttempt] = useState(0)
  const [enAttempt, setEnAttempt] = useState(0)
  // fires immediately on ?q= — in parallel with (never waiting on) the dicts
  const translation = useTranslation(q, jpAttempt)
  const [noticeOpen, setNoticeOpen] = useState(false)

  const jp = useBreakdown(q, smart, dicts)
  const enToJa = useEnToJa(en, enAttempt)
  const enBd = useBreakdown(
    enToJa?.status === 'done' ? enToJa.ja : undefined,
    smart,
    dicts,
  )
  const active = dir === 'en' ? enBd : jp
  const result = active.result
  const download = active.download ?? manualDownload
  const analyzerFailed = active.analyzerFailed || manualFailed
  const extLoading = active.extLoading
  const activeText = dir === 'en' ? enText : text
  const maxLen = dir === 'en' ? EN_MAX_LEN : MAX_LEN
  const overLimit = activeText.length > maxLen

  // custom resize handle: the native corner grip is nearly unhittable once
  // the textarea's scrollbar appears, so a full-width drag strip replaces it
  const taRef = useRef<HTMLTextAreaElement>(null)
  const [taHeight, setTaHeight] = useState<number | null>(null)

  // auto-fit the box to its content (paste, typing, ?q= restore). Grow-only:
  // a manually dragged-larger box never snaps back while typing — the drag
  // handle still resizes both ways and double-click resets to the default
  // ocrView is a dep: a scan can set the text while the textarea is hidden
  // (zero scrollHeight) — re-measure when it comes back into view
  useLayoutEffect(() => {
    const ta = taRef.current
    if (!ta || ta.scrollHeight <= ta.clientHeight) return
    // style.height is border-box; scrollHeight excludes the borders
    setTaHeight(Math.max(128, ta.scrollHeight + ta.offsetHeight - ta.clientHeight))
  }, [text, enText, dir, ocrView])

  // the type↔scan swap gets a barely-there entrance on the incoming view
  // (120 ms fade + 3 px rise — views are display-toggled so a CSS class
  // can't replay; WAAPI is the one JS-driven motion, decision 68). Skipped
  // for keyboard activation (decision 48) and for reduced motion — the
  // global CSS clamp can't reach WAAPI.
  const textViewRef = useRef<HTMLDivElement>(null)
  const scanViewRef = useRef<HTMLDivElement>(null)
  const prevOcrView = useRef(ocrView)
  useLayoutEffect(() => {
    if (prevOcrView.current === ocrView) return
    prevOcrView.current = ocrView
    if (ocrByKeyboard.current) return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const el = ocrView ? scanViewRef.current : textViewRef.current
    el?.animate(
      [
        { opacity: 0, transform: 'translateY(3px)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 120, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
    )
  }, [ocrView])
  const startResize = (e: ReactPointerEvent<HTMLDivElement>) => {
    const ta = taRef.current
    if (!ta) return
    e.preventDefault()
    const startY = e.clientY
    const startH = ta.offsetHeight
    const handle = e.currentTarget
    handle.setPointerCapture(e.pointerId)
    const move = (ev: PointerEvent) => setTaHeight(Math.max(128, startH + ev.clientY - startY))
    const stop = () => {
      handle.removeEventListener('pointermove', move)
      handle.removeEventListener('pointerup', stop)
      handle.removeEventListener('pointercancel', stop)
    }
    handle.addEventListener('pointermove', move)
    handle.addEventListener('pointerup', stop)
    handle.addEventListener('pointercancel', stop)
  }

  const onInput = (raw: string) => {
    setDictsWanted(true)
    if (dir === 'en') {
      const clean = stripNonEnglish(raw)
      setEnBlocked(clean.length !== raw.length)
      setEnText(clean.slice(0, EDIT_CEILING))
      return
    }
    const clean = stripJapaneseInput(raw)
    setBlocked(clean.length !== raw.length)
    setText(clean.slice(0, EDIT_CEILING))
  }

  // inputs live in ?q=/?en= so the breakdowns survive navigating to a word's
  // detail page and coming back (and palette hand-offs auto-run). Functional
  // search updates keep the OTHER tab's committed sentence intact.
  const breakDown = () => {
    if (overLimit) return // over-cap text is edited down first, never committed
    if (dir === 'en') {
      const trimmed = enText.trim()
      if (trimmed) {
        // identical text → same ?en= → the effect wouldn't re-fire; when the
        // last translation failed, the click must mean "retry"
        if (trimmed === en && enToJa?.status === 'error') setEnAttempt((a) => a + 1)
        navigate({ search: (prev) => ({ ...prev, en: trimmed, dir: 'en' }), replace: true })
      }
      return
    }
    const trimmed = text.trim()
    if (trimmed && hasJapaneseScript(trimmed)) {
      if (trimmed === q && translation?.status === 'error') setJpAttempt((a) => a + 1)
      navigate({ search: (prev) => ({ ...prev, q: trimmed }), replace: true })
    }
  }

  const setDir = (d: 'ja' | 'en') => {
    if (d === dir) return
    navigate({
      search: (prev) => ({ ...prev, dir: d === 'en' ? 'en' : undefined }),
      replace: true,
    })
  }

  const enableSmart = () => {
    localStorage.setItem(SMART_KEY, '1')
    setManualFailed(false)
    setSmart(true) // re-runs the parse effects when a sentence is present
    // start the download right away — the user just approved it
    if (!tokenizerReady()) {
      setManualDownload({ done: 0, total: 12 })
      loadTokenizer((done, total) => setManualDownload({ done, total }))
        .then(() => setManualDownload(null))
        .catch(() => {
          setManualDownload(null)
          setManualFailed(true)
        })
    }
  }

  const toggleSmart = () => {
    if (smart) {
      setSmart(false)
      localStorage.setItem(SMART_KEY, '0')
      return
    }
    // the confirm dialog exists to announce the download — skip it when the
    // analyzer is already loaded this session or was confirmed before
    // (the dictionary sits in the browser's HTTP cache)
    const confirmedBefore =
      localStorage.getItem(SMART_KEY) !== null ||
      localStorage.getItem(LEGACY_SMART_KEY) !== null
    if (tokenizerReady() || confirmedBefore) enableSmart()
    else setConfirmOpen(true)
  }

  const confirmSmart = () => {
    setConfirmOpen(false)
    enableSmart()
  }

  // "Scan Image" (OCR) mirrors the Smart Parsing gating: a consent dialog
  // announces the download once, then the sticky key skips straight in.
  // It toggles the INPUT VIEW — the scan surface replaces the textarea
  // (never both at once), and neither side resets on a toggle: the panel
  // stays mounted (hidden) so an accidental flip loses no image, and the
  // typed text lives in route state regardless.
  const toggleOcr = (e: ReactMouseEvent<HTMLButtonElement>) => {
    ocrByKeyboard.current = e.detail === 0
    if (ocrView) {
      setOcrView(false)
      return
    }
    if (localStorage.getItem(OCR_KEY) !== null) {
      setOcrMounted(true)
      setOcrView(true)
    } else {
      setOcrConfirmOpen(true)
    }
  }
  const confirmOcr = () => {
    localStorage.setItem(OCR_KEY, '1')
    setOcrConfirmOpen(false)
    setOcrMounted(true)
    setOcrView(true)
  }
  // free the OCR worker's wasm heap when leaving the page — no-op unless
  // the lazy chunk actually loaded this visit
  useEffect(() => () => destroyOcrIfLoaded(), [])

  /**
   * OCR result hand-off. `clean` already passed the mode's cleaner; land it
   * in the active tab and break down immediately when it fits the cap —
   * committing before the dicts finish loading is safe, useBreakdown re-runs
   * when they arrive. Over the cap: the text stays editable, Break Down is
   * already blocked by overLimit, and the panel shows what happened.
   */
  const applyOcrText = (clean: string): OcrOutcome => {
    setDictsWanted(true)
    const capped = clean.slice(0, EDIT_CEILING)
    if (dir === 'en') {
      setEnBlocked(false)
      setEnText(capped)
    } else {
      setBlocked(false)
      setText(capped)
    }
    const outcome = ocrOutcome(capped, dir === 'en' ? EN_MAX_LEN : MAX_LEN)
    if (outcome === 'commit') {
      const trimmed = capped.trim()
      if (dir === 'en') {
        navigate({ search: (prev) => ({ ...prev, en: trimmed, dir: 'en' }), replace: true })
      } else {
        navigate({ search: (prev) => ({ ...prev, q: trimmed }), replace: true })
      }
    }
    // NO auto-flip back to the text view — a surprise view swap read as
    // confusing (owner feedback); the panel shows the outcome in place and
    // the user leaves via Back to Text when ready
    return outcome
  }

  /**
   * "Use as Input" from the review accordion: the RAW detected text goes
   * through the normal typing filter (charset strip + ceiling, blocked
   * notice if characters fall away) and the view flips to the textarea for
   * editing — deliberately NO auto-breakdown; picking raw over the cleaned
   * result means the user wants to fix it up first.
   */
  const useRawAsInput = (raw: string) => {
    onInput(raw.trim()) // Tesseract output ends in newlines — drop the edges
    setOcrView(false)
  }

  const words = useMemo(() => (result ? uniqueWords(result.segments) : []), [result])

  return (
    <TooltipPrimitive.Provider delayDuration={150}>
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <h1 className="text-2xl font-semibold">{L('Sentence Parser', 'Phân tích câu')}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {L(
              'Paste a Japanese sentence, or English text to translate, and see it broken down word by word. Hover for a quick explanation, or click a word for more details.',
              'Dán một câu tiếng Nhật hoặc văn bản tiếng Việt cần dịch để xem phân tích từng từ. Di chuột để xem nhanh, hoặc nhấp vào từng từ để xem chi tiết.',
            )}
          </p>
        </div>

        <div className="rounded-lg border border-foreground/40 bg-muted/50 text-sm">
          <button
            type="button"
            onClick={() => setNoticeOpen((o) => !o)}
            aria-expanded={noticeOpen}
            className="flex w-full items-center gap-1.5 px-3.5 py-3 text-left font-medium"
          >
            <TriangleAlert className="size-4 shrink-0" /> {L('Important Notice', 'Lưu ý quan trọng')}
            <ChevronDown
              className={cn(
                'ml-auto size-4 shrink-0 transition-transform duration-100',
                noticeOpen && 'rotate-180',
              )}
            />
          </button>
          {noticeOpen && (
            <ul className="list-disc space-y-1 pr-3.5 pb-3 pl-8 text-muted-foreground">
              <li>
                {L(
                  <>
                    The default breakdown is heuristic dictionary matching, not a full
                    grammar analyzer — incoherent sentences, typos, or unusual
                    spellings will produce an inaccurate breakdown. Turning on{' '}
                    <span className="font-medium">Smart Parsing</span> (a one-time
                    ~17&nbsp;MB download) switches to a proper morphological analyzer,
                    which is much better but still not infallible.
                  </>,
                  <>
                    Chế độ phân tích mặc định chỉ khớp từ điển theo quy tắc đơn giản,
                    không phải bộ phân tích ngữ pháp đầy đủ, nên câu rời rạc, lỗi chính
                    tả hoặc cách viết hiếm gặp sẽ cho kết quả sai lệch. Bật{' '}
                    <span className="font-medium">Phân tích thông minh</span> (tải một
                    lần ~17&nbsp;MB) để dùng bộ phân tích hình thái học chuẩn xác hơn,
                    dù vẫn không tuyệt đối.
                  </>,
                )}
              </li>
              <li>
                {L(
                  <>
                    The Japanese tab accepts <span lang="ja">かな</span>,{' '}
                    <span lang="ja">漢字</span>, numbers (<span lang="ja">3人</span>,{' '}
                    <span lang="ja">２０時</span>), and ASCII/full-width Latin letters.
                    Latin names are preserved for translation and shown in the
                    breakdown as untagged gray context, but they are not analyzed or
                    included in Words Found. Romaji is not transliterated, so type{' '}
                    <span lang="ja">たべた</span>, not &quot;tabeta&quot;, when you want a
                    Japanese word analyzed.
                  </>,
                  <>
                    Tab Nhật → Việt nhận <span lang="ja">かな</span>,{' '}
                    <span lang="ja">漢字</span>, chữ số (<span lang="ja">3人</span>,{' '}
                    <span lang="ja">２０時</span>), và chữ Latin thường hoặc toàn giác.
                    Tên Latin được giữ lại để dịch và hiển thị màu xám làm ngữ cảnh,
                    nhưng không được phân tích hay tính vào Từ tìm được. Romaji không
                    được chuyển tự, nên hãy gõ <span lang="ja">たべた</span> thay vì
                    &quot;tabeta&quot; nếu muốn phân tích từ tiếng Nhật.
                  </>,
                )}
              </li>
              <li>
                {L(
                  <>
                    The <span className="font-medium">English → Japanese</span> tab
                    accepts English only: the sentence is machine-translated to
                    Japanese first, and the breakdown parses that generated
                    Japanese. Incoherent, grammatically incorrect, or non-English
                    input will yield an inaccurate translation and breakdown — this
                    tool only parses; it never fixes input mistakes.
                  </>,
                  <>
                    Tab <span className="font-medium">Việt → Nhật</span> chỉ nhận tiếng
                    Việt: câu sẽ được dịch máy sang tiếng Nhật trước, rồi phân tích phần
                    tiếng Nhật đó. Câu nhập lộn xộn, sai ngữ pháp hoặc không phải tiếng
                    Việt sẽ cho bản dịch và phân tích thiếu chính xác, vì công cụ chỉ
                    phân tích chứ không tự sửa lỗi đầu vào.
                  </>,
                )}
              </li>
              <li>
                {L(
                  <>
                    Only JLPT-listed words are clickable in the default mode. With
                    Smart Parsing, other dictionary words link too (marked{' '}
                    <span className="font-medium">Beyond</span>), and anything not in
                    the dictionary still shows its reading and part of speech on
                    hover.
                  </>,
                  <>
                    Ở chế độ mặc định chỉ các từ thuộc danh sách JLPT mới nhấp được. Khi
                    bật Phân tích thông minh, các từ khác trong từ điển cũng liên kết
                    được (gắn nhãn <span className="font-medium">Ngoài JLPT</span>), và từ
                    chưa có trong từ điển vẫn hiện cách đọc cùng từ loại khi di chuột.
                  </>,
                )}
              </li>
            </ul>
          )}
        </div>

        <div className="space-y-2">
          {/* direction tabs: two independent features — each keeps its own
              input and result; switching never resets or transfers them */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <SegmentedTabs aria-label={L('Translation direction', 'Hướng dịch')}>
              {(
                [
                  ['ja', L('Japanese → English', 'Nhật → Việt')],
                  ['en', L('English → Japanese', 'Việt → Nhật')],
                ] as const
              ).map(([d, label]) => (
                <SegmentedTab
                  key={d}
                  active={dir === d}
                  onClick={() => setDir(d)}
                >
                  {label}
                </SegmentedTab>
              ))}
            </SegmentedTabs>
            {/* the two sticky feature chips live together up here, visible
                in BOTH input views: Smart Parsing changes how any breakdown
                parses (scans auto-break-down, so it must stay reachable in
                scan view too), Scan Image swaps what the input area is */}
            <div className="flex items-center gap-2">
              <Chip
                active={smart}
                onClick={toggleSmart}
                title={L(
                  'segment with the kuromoji morphological analyzer (one-time ~17 MB download)',
                  'tách từ bằng bộ phân tích hình thái kuromoji (tải một lần ~17 MB)',
                )}
              >
                <span className="flex items-center gap-1">
                  <Sparkles className="size-3" /> {L('Smart Parsing', 'Phân tích thông minh')}
                </span>
              </Chip>
              <Chip
                active={ocrView}
                onClick={toggleOcr}
                disabled={!OCR_SUPPORTED}
                title={
                  OCR_SUPPORTED
                    ? ocrView
                      ? L(
                          'back to typing (the scanned image is kept)',
                          'quay lại gõ chữ (ảnh đã quét vẫn được giữ)',
                        )
                      : L(
                          'scan text out of an image — on-device OCR (one-time ~3.5 MB download)',
                          'quét chữ từ ảnh bằng OCR trên thiết bị (tải một lần ~3.5 MB)',
                        )
                    : L(
                        "this browser can't run the on-device OCR engine (WebAssembly required)",
                        'trình duyệt này không chạy được OCR trên thiết bị (cần WebAssembly)',
                      )
                }
              >
                <span className="flex items-center gap-1">
                  <ScanText className="size-3" /> {L('Scan Image', 'Quét ảnh')}
                </span>
              </Chip>
            </div>
          </div>
          {dir === 'en' && (
            <p className="text-xs text-muted-foreground">
              {L(
                'English input only. The sentence is machine-translated to Japanese, then broken down.',
                'Chỉ nhập tiếng Việt. Câu sẽ được dịch máy sang tiếng Nhật rồi phân tích.',
              )}
            </p>
          )}
          {/* one wrapper per view so the swap can animate the whole
              incoming side (textarea + its controls) as a unit */}
          <div ref={textViewRef} className={cn('space-y-2', ocrView && 'hidden')}>
          <div>
            <textarea
              ref={taRef}
              value={activeText}
              onChange={(e) => onInput(e.target.value)}
              onFocus={() => setDictsWanted(true)}
              lang={dir === 'en' ? 'en' : 'ja'}
              rows={4}
              style={taHeight ? { height: `${taHeight}px` } : undefined}
              placeholder={
                dir === 'en'
                  ? L(
                      'The best part of traveling is, after all, eating the local specialties.',
                      'Điều tuyệt nhất khi đi du lịch suy cho cùng vẫn là thưởng thức đặc sản địa phương.',
                    )
                  : '旅行の楽しみは、何といってもやはり、その土地の名物料理を食べることだろう。'
              }
              className="min-h-32 w-full resize-none rounded-md border bg-transparent px-3 py-2 text-lg outline-none placeholder:text-muted-foreground/60 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
            />
            <div
              onPointerDown={startResize}
              onDoubleClick={() => setTaHeight(null)}
              role="separator"
              aria-orientation="horizontal"
              aria-label={L('Resize the sentence input', 'Đổi kích thước ô nhập câu')}
              title={L('Drag to resize — double-click to reset', 'Kéo để đổi kích thước, nhấp đúp để đặt lại')}
              className="group flex h-4 w-full cursor-ns-resize touch-none items-center justify-center"
            >
              <div className="h-1 w-16 rounded-full bg-border transition-colors duration-100 group-hover:bg-muted-foreground/40" />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">
              {dir === 'ja' && blocked && (
                <span className="text-destructive">
                  {L(
                    'Unsupported characters were removed — use kana, kanji, A–Z/Ａ–Ｚ, and numbers.',
                    'Đã xóa ký tự không hỗ trợ, chỉ dùng kana, kanji, A–Z/Ａ–Ｚ và chữ số.',
                  )}{' '}
                </span>
              )}
              {dir === 'en' && enBlocked && (
                <span className="text-destructive">
                  {L(
                    'Non-English characters were removed. This mode accepts English only.',
                    'Đã xóa ký tự không hợp lệ. Chế độ này chỉ nhận tiếng Việt.',
                  )}{' '}
                </span>
              )}
              <span className={overLimit ? 'font-medium text-destructive' : undefined}>
                {activeText.length}/{maxLen}
              </span>
              {overLimit && (
                <span className="text-destructive">
                  {' '}
                  {L(
                    `— ${activeText.length - maxLen} over the limit; shorten the text to break it down`,
                    `, dư ${activeText.length - maxLen} ký tự, hãy rút ngắn để phân tích`,
                  )}
                </span>
              )}
            </p>
            <Button
              onClick={breakDown}
              disabled={
                !dicts ||
                overLimit ||
                (dir === 'ja' ? !hasJapaneseScript(activeText) : !activeText.trim())
              }
            >
              {dicts || !dictsWanted
                ? dir === 'en'
                  ? L('Translate & Break Down', 'Dịch & phân tích')
                  : L('Break Down', 'Phân tích')
                : L('Loading dictionary…', 'Đang tải từ điển…')}
            </Button>
          </div>
          </div>
          {/* mounted once, then only hidden — a toggle never drops the
              scanned image, the warm engine, or an in-flight recognition */}
          {ocrMounted && (
            <div ref={scanViewRef} className={cn(!ocrView && 'hidden')}>
              <Suspense
                fallback={<div className="h-24 animate-pulse rounded-lg border bg-muted/30" />}
              >
                <OcrPanel
                  dir={dir}
                  visible={ocrView}
                  onText={applyOcrText}
                  onUseRaw={useRawAsInput}
                  onClose={() => setOcrView(false)}
                />
              </Suspense>
            </div>
          )}
          {dir === 'en' && enToJa?.status === 'loading' && (
            <p className="text-xs text-muted-foreground">
              {L('Translating to Japanese…', 'Đang dịch sang tiếng Nhật…')}
            </p>
          )}
          {dir === 'en' && enToJa?.status === 'error' && (
            <p className="text-xs text-destructive">
              {L(
                <>
                  The translation services couldn&apos;t produce Japanese —{' '}
                  <button
                    type="button"
                    onClick={() => setEnAttempt((a) => a + 1)}
                    className="cursor-pointer underline underline-offset-2"
                  >
                    try again
                  </button>
                  , or{' '}
                  <a
                    className="underline underline-offset-2"
                    href={`https://translate.google.com/?sl=${getGloss()}&tl=ja&text=${encodeURIComponent(en ?? '')}&op=translate`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    open Google Translate
                  </a>{' '}
                  and paste the result into the Japanese tab.
                </>,
                <>
                  Dịch vụ dịch không tạo được tiếng Nhật, hãy{' '}
                  <button
                    type="button"
                    onClick={() => setEnAttempt((a) => a + 1)}
                    className="cursor-pointer underline underline-offset-2"
                  >
                    thử lại
                  </button>
                  , hoặc{' '}
                  <a
                    className="underline underline-offset-2"
                    href={`https://translate.google.com/?sl=${getGloss()}&tl=ja&text=${encodeURIComponent(en ?? '')}&op=translate`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    mở Google Translate
                  </a>{' '}
                  rồi dán kết quả vào tab Nhật → Việt.
                </>,
              )}
            </p>
          )}
          {download && (
            <p className="text-xs text-muted-foreground">
              {L(
                `Downloading the analyzer… ${download.done}/${download.total} files (one-time, cached afterwards)`,
                `Đang tải bộ phân tích… ${download.done}/${download.total} tệp (chỉ một lần, sau đó được lưu đệm)`,
              )}
            </p>
          )}
          {analyzerFailed && (
            <p className="text-xs text-destructive">
              {L(
                "The analyzer couldn't be downloaded — showing the basic dictionary-match breakdown instead.",
                'Không tải được bộ phân tích, đang hiển thị bản phân tích khớp từ điển cơ bản.',
              )}
            </p>
          )}
          {extLoading && (
            <p className="text-xs text-muted-foreground">
              {L(
                'Checking the full dictionary for words outside the JLPT lists…',
                'Đang tra từ điển đầy đủ cho các từ ngoài danh sách JLPT…',
              )}
            </p>
          )}
        </div>

        {/* EN→JP: the generated Japanese is the sentence being parsed —
            shown above its breakdown with an honest provenance note */}
        {dir === 'en' && enToJa?.status === 'done' && (
          <section>
            <h2 className="mb-2 text-lg font-semibold">
              {L('Japanese Translation', 'Bản dịch tiếng Nhật')}
            </h2>
            <p className="rounded-lg border p-4 text-xl/relaxed">
              <JaText text={enToJa.ja} />
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              {L(
                <>
                  Machine translation via{' '}
                  {enToJa.provider === 'google' ? 'Google Translate' : 'MyMemory'} — may be
                  imperfect; the breakdown below parses this generated sentence.
                  {enToJa.truncated && ` Trimmed to the parser's ${MAX_LEN}-character limit.`}
                </>,
                <>
                  Dịch máy qua{' '}
                  {enToJa.provider === 'google' ? 'Google Translate' : 'MyMemory'}, có thể
                  chưa tự nhiên; phần phân tích bên dưới xử lý câu tiếng Nhật này.
                  {enToJa.truncated && ` Đã cắt bớt theo giới hạn ${MAX_LEN} ký tự.`}
                </>,
              )}
            </p>
          </section>
        )}

        {result && (
          <>
            <section>
              <div className="mb-2 flex items-center gap-1.5">
                <h2 className="text-lg font-semibold">{L('Breakdown', 'Phân tích câu')}</h2>
                <CopyButton
                  text={result.segments.map((seg) => seg.text).join('')}
                  label={L('Copy the broken-down sentence', 'Sao chép câu đã phân tích')}
                />
              </div>
              <p className="mb-3 text-xs text-muted-foreground">
                {L(
                  'Dotted words are recognized. Hover for a quick look, click for a summary popup. Latin text stays visible in gray but is not analyzed.',
                  'Các từ có gạch chân là từ đã nhận dạng. Di chuột để xem nhanh, nhấp để mở tóm tắt. Chữ Latin hiện màu xám và không được phân tích.',
                )}
              </p>
              <p className="rounded-lg border p-4 text-2xl/loose">
                {result.segments.map((seg, i) =>
                  seg.literal === 'latin' ? (
                    <LatinSpan key={i} text={seg.text} />
                  ) : seg.word ? (
                    <WordSpan key={i} word={seg.word} token={seg.token} onSelect={setSelectedWord} />
                  ) : seg.token ? (
                    <TokenSpan key={i} text={seg.text} token={seg.token} />
                  ) : (
                    <span key={i} lang="ja" className="text-muted-foreground">
                      {seg.text}
                    </span>
                  ),
                )}
              </p>
              {result.engine === 'accurate' ? (
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  {LEGEND.map((l) => (
                    <span key={l.key} className="flex items-center gap-1">
                      <span className={cn('w-5 border-b-2 border-foreground', l.swatch)} />
                      {l.label}
                    </span>
                  ))}
                  <span>
                    {L(
                      '· faded underline = not in the dictionary · faint dots = particles & endings',
                      '· gạch mờ = chưa có trong từ điển · chấm mờ = trợ từ & đuôi chia',
                    )}
                  </span>
                </div>
              ) : (
                !smart && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    {L(
                      'Tip: enable Smart Parsing for analyzer-grade segmentation, furigana on every word, and hover info for non-JLPT words.',
                      'Mẹo: bật Phân tích thông minh để tách từ chính xác hơn, hiện furigana mọi từ và xem thông tin từ ngoài JLPT khi di chuột.',
                    )}
                  </p>
                )
              )}
            </section>

            {/* JP→EN only — in EN→JP mode the English is the user's input */}
            {dir === 'ja' && (
              <TranslationSection
                sentence={q ?? ''}
                state={translation}
                onRetry={() => setJpAttempt((a) => a + 1)}
              />
            )}

            <section>
              <h2 className="mb-2 text-lg font-semibold">
                {L('Words Found', 'Từ tìm được')}
                {words.length > 0 ? ` (${words.length})` : ''}
              </h2>
              {words.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {L(
                    'Nothing recognized. The sentence may use words outside the JLPT lists, or an unusual spelling.',
                    'Không nhận dạng được từ nào. Câu có thể dùng từ ngoài danh sách JLPT hoặc cách viết hiếm gặp.',
                  )}
                </p>
              ) : (
                // grid-cols-1 (minmax(0,1fr)): an implicit auto column grows past the
                // viewport when a row's single-line width exceeds it (long glosses)
                <div className="grid grid-cols-1 gap-1.5">
                  {words.map((word) => (
                    <button
                      key={`${word.entry.id}:${word.surface}`}
                      type="button"
                      onClick={() => setSelectedWord(word)}
                      className="fx flex flex-wrap items-baseline gap-x-2.5 gap-y-1 rounded-md border p-2.5 text-left"
                    >
                      <Furigana segments={word.entry.furigana} className="shrink-0 text-base" />
                      {word.formLabel && (
                        <span lang="ja" className="text-sm text-muted-foreground">
                          {word.surface}
                        </span>
                      )}
                      <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
                        {word.entry.gloss.join('; ')}
                      </span>
                      {word.formLabel && (
                        <Badge variant="outline" className="px-1.5 font-normal text-primary">
                          {word.formLabel === 'Conjugated'
                            ? L('Conjugated form', 'Dạng đã chia')
                            : word.formLabel}
                        </Badge>
                      )}
                      {word.isVerb ? (
                        <Badge
                          variant="outline"
                          className="px-1.5 font-normal text-muted-foreground"
                        >
                          {L('Verb', 'Động từ')}
                        </Badge>
                      ) : (
                        <PosBadge pos={(word.entry as VocabEntry).pos} />
                      )}
                      <LevelBadge level={word.entry.jlpt} />
                    </button>
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        {!result && (
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <ScanText className="size-3.5" />
            {L(
              <>
                Tip: the Ctrl/Cmd+K search offers &quot;Break Down as Sentence&quot; when a
                Japanese query matches no word.
              </>,
              <>
                Mẹo: ô tìm kiếm Ctrl/Cmd+K có nút &quot;Phân tích câu&quot; khi từ khóa
                tiếng Nhật không khớp từ nào.
              </>,
            )}
          </p>
        )}

        <WordSummaryDialog word={selectedWord} onClose={() => setSelectedWord(null)} />

        {/* both opt-in dialogs share one shape: tinted feature icon +
            title, one-line pitch, and the download callout as the visual
            centerpiece — the user should never be surprised by the size */}
        <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <div className="flex items-center gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10">
                  <Sparkles className="size-5 text-primary" />
                </div>
                <DialogTitle>{L('Enable Smart Parsing?', 'Bật Phân tích thông minh?')}</DialogTitle>
              </div>
              <DialogDescription>
                {L(
                  'Sentences get segmented by the kuromoji morphological analyzer: better word boundaries, furigana on every word, and clickable entries even beyond the JLPT lists.',
                  'Câu được tách bằng bộ phân tích hình thái kuromoji: ranh giới từ chuẩn hơn, có furigana cho mọi từ và nhấp xem được cả từ ngoài danh sách JLPT.',
                )}
              </DialogDescription>
            </DialogHeader>
            <div className="rounded-lg border border-primary/30 bg-primary/5 p-3">
              <p className="flex items-center gap-2 text-sm font-semibold">
                <HardDriveDownload className="size-4 shrink-0 text-primary" />
                {L(<>One-time download: ~17&nbsp;MB</>, <>Tải một lần: ~17&nbsp;MB</>)}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {L(
                  <>
                    The analyzer + its IPADIC dictionary, cached by your browser
                    afterwards. Sentences with words beyond the JLPT lists add a
                    ~6&nbsp;MB full-dictionary index on first use.
                  </>,
                  <>
                    Gồm bộ phân tích và từ điển IPADIC, được trình duyệt lưu đệm
                    sau khi tải. Câu có từ ngoài JLPT sẽ tải thêm chỉ mục từ
                    điển đầy đủ ~6&nbsp;MB ở lần đầu.
                  </>,
                )}
              </p>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setConfirmOpen(false)}>
                {L('Cancel', 'Hủy')}
              </Button>
              <Button onClick={confirmSmart}>
                <HardDriveDownload /> {L('Download & Enable', 'Tải & bật')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={ocrConfirmOpen} onOpenChange={setOcrConfirmOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <div className="flex items-center gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10">
                  <ScanText className="size-5 text-primary" />
                </div>
                <DialogTitle>{L('Enable Image Scanning?', 'Bật quét chữ từ ảnh?')}</DialogTitle>
              </div>
              <DialogDescription>
                {L(
                  'Read printed text straight out of images — paste, upload, or photograph it, and the result lands in the input box ready to break down.',
                  'Đọc chữ in trực tiếp từ ảnh: dán, tải lên hoặc chụp ảnh, kết quả sẽ đưa vào ô nhập để phân tích ngay.',
                )}
              </DialogDescription>
            </DialogHeader>
            <div className="rounded-lg border border-primary/30 bg-primary/5 p-3">
              <p className="flex items-center gap-2 text-sm font-semibold">
                <HardDriveDownload className="size-4 shrink-0 text-primary" />
                {L(<>One-time download: ~3.5&nbsp;MB</>, <>Tải một lần: ~3.5&nbsp;MB</>)}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {L(
                  <>
                    The Tesseract OCR engine (~1.8&nbsp;MB) plus the active
                    tab&apos;s recognition model (Japanese ~1.5&nbsp;MB / English
                    ~2&nbsp;MB), cached by your browser afterwards. Vertical
                    Japanese is an optional separate ~1.9&nbsp;MB model, confirmed
                    only when selected.
                  </>,
                  <>
                    Gồm bộ máy Tesseract OCR (~1.8&nbsp;MB) cùng mô hình nhận dạng
                    của tab đang chọn (tiếng Nhật ~1.5&nbsp;MB / tiếng Anh
                    ~2&nbsp;MB), sau đó được trình duyệt lưu đệm. Chữ Nhật dọc
                    dùng mô hình riêng tùy chọn (~1.9&nbsp;MB), chỉ hỏi tải khi
                    bạn chọn.
                  </>,
                )}
              </p>
            </div>
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <ShieldCheck className="size-4 shrink-0 text-success" />
              {L(
                'Scanning runs entirely on this device — images never leave your browser.',
                'Quét ảnh chạy hoàn toàn trên thiết bị, ảnh không rời khỏi trình duyệt của bạn.',
              )}
            </p>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOcrConfirmOpen(false)}>
                {L('Cancel', 'Hủy')}
              </Button>
              <Button onClick={confirmOcr}>
                <HardDriveDownload /> {L('Download & Enable', 'Tải & bật')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </TooltipPrimitive.Provider>
  )
}
