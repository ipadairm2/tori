import { memo, useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Check, Eye, EyeOff, RotateCcw } from 'lucide-react'
import { toHiragana } from 'wanakana'
import { RubyPair } from '@/components/course/ReadingFurigana'
import { GrammarStructure } from '@/components/grammar/GrammarStructure'
import { EntityPreview } from '@/components/preview/EntityPreview'
import type { TransitivityData } from '@/components/reference/TransitivityView'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Chip } from '@/components/ui/chip'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { SegmentedTab, SegmentedTabs } from '@/components/ui/segmented-tabs'
import { ExampleJa, ParseSentenceLink } from '@/components/verbs/ExampleSentences'
import { Furigana } from '@/components/verbs/Furigana'
import { SearchBox } from '@/components/verbs/SearchBox'
import { useExampleGloss, useWordGloss } from '@/components/verbs/word-gloss'
import { POS_LABELS } from '@/components/vocab/PosBadge'
import { searchGrammar } from '@/lib/data/grammar-search'
import { loadLexicon } from '@/lib/data/lexicon'
import { loadGrammarLevel, loadVerbLevel, loadVocabLevel } from '@/lib/data/loader'
import { foldVi, normalizeQuery, searchWords } from '@/lib/data/search'
import type { GrammarEntry, VerbEntry, VocabEntry, VocabPos } from '@/lib/data/types'
import { useExamStore } from '@/lib/exams/store'
import { L } from '@/lib/lang'
import { useGloss, useT } from '@/lib/tori/gloss'
import { loadGrammarIndex, loadN4Cram, toriJson } from '@/lib/tori/loader'
import {
  countKnownByPrefix,
  resetN4CramState,
  toggleN4CramKnown,
  useN4CramKnown,
} from '@/lib/tori/n4-cram-store'
import type {
  CriticalRevisionData,
  GrammarIndex,
  N4CramData,
  N4CramKanjiItem,
  N4CramKatakanaItem,
  ToriLexicon,
} from '@/lib/tori/types'
import { cn } from '@/lib/utils'

export type CramTab = 'grammar' | 'kanji' | 'vocab' | 'katakana' | 'survival'

type GrammarFilter = 'all' | 'high-yield' | 'pitfall'
type KanjiFilter = 'all' | 'course' | 'high-freq'
type VocabFilter = 'all' | 'verbs' | 'adj' | 'adv' | 'noun' | 'course'
type KatakanaFilter = 'all' | 'traps' | 'cognates'

const GRAMMAR_PAGE = 40
const KANJI_PAGE = 36
const VOCAB_PAGE = 80
const KATAKANA_PAGE = 80

const isPureKatakanaWord = (kanji: string, kana: string) => {
  const s = kanji || kana
  return s.length > 0 && /^[\u30A0-\u30FFー・Ａ-Ｚａ-ｚA-Za-z\s]+$/.test(s) && /[\u30A1-\u30FA]/.test(s)
}

const ADJ_POS = new Set<VocabPos>(['adj-i', 'adj-na'])
const ADV_CONJ_POS = new Set<VocabPos>([
  'adverb',
  'conjunction',
  'particle',
  'expression',
  'interjection',
])

type CramVocabRow =
  | { kind: 'verb'; key: string; word: VerbEntry }
  | { kind: 'vocab'; key: string; word: VocabEntry }

interface SurvivalPlanBlock {
  id: string
  slot: string
  duration: string
  title: string
  focus: string
  actionTab?: CramTab
  actionLabel?: string
  href?: '/exams'
}

const CRAM_PLAN_BLOCKS: SurvivalPlanBlock[] = [
  {
    id: 'b1',
    slot: L('Block 1 · Morning', 'Khung 1 · Sáng'),
    duration: L('90m', '90 phút'),
    title: L('High-Yield Grammar & Traps', 'Ngữ pháp trọng tâm & bẫy thi'),
    focus: L(
      'Sweep S/A-tier N4 patterns first: ている/てある/ておく, そうだ/ようだ/らしい, conditionals (たら/ば/と/なら), passive & causative. Read each watch-out pitfall aloud.',
      'Quét trước ngữ pháp hạng S/A: ている/てある/ておく, そうだ/ようだ/らしい, câu điều kiện (たら/ば/と/なら), bị động & sai khiến. Đọc kỹ phần lưu ý bẫy.',
    ),
    actionTab: 'grammar',
    actionLabel: L('Open Grammar', 'Mở Ngữ pháp'),
  },
  {
    id: 'b2',
    slot: L('Block 2 · Late Morning', 'Khung 2 · Cuối sáng'),
    duration: L('90m', '90 phút'),
    title: L('166 N4 Kanji Active Recall', 'Quét nhanh 166 Kanji N4'),
    focus: L(
      'Turn on Self-Test mode and check off every kanji you recognize instantly with its N4 words. Leave tricky readings unchecked for tonight’s final sweep.',
      'Bật chế độ Tự kiểm tra (ẩn nghĩa), tích ✓ những chữ nhận ra ngay cùng từ ghép N4. Chừa lại chữ đọc khó để tối quét lần cuối.',
    ),
    actionTab: 'kanji',
    actionLabel: L('Open Kanji', 'Mở Kanji'),
  },
  {
    id: 'b3',
    slot: L('Block 3 · Afternoon', 'Khung 3 · Đầu chiều'),
    duration: L('90m', '90 phút'),
    title: L('Core Verbs, Adverbs & Course Words', 'Động từ, trạng từ & từ giáo trình'),
    focus: L(
      'Drill Verbs first (watch transitivity pairs), then Adverbs & Conjunctions (M3/M5 favorites like かならず, ぜんぜん, やっぱり, たぶん), then Course Words.',
      'Ôn Động từ trước (chú ý cặp tự-tha), sau đó Trạng từ & Liên từ (rất hay ra M3/M5 như かならず, ぜんぜん, やっぱり), rồi đến Từ giáo trình.',
    ),
    actionTab: 'vocab',
    actionLabel: L('Open Vocab', 'Mở Từ vựng'),
  },
  {
    id: 'b4',
    slot: L('Block 4 · Late Afternoon', 'Khung 4 · Cuối chiều'),
    duration: L('60m', '60 phút'),
    title: L('Keigo, Giving/Receiving & Timed Check', 'Kính ngữ, cho-nhận & làm thử bấm giờ'),
    focus: L(
      'Lock in あげる/くれる/もらう direction and irregular Keigo pairs below, then run one focused timed section or review your Mistake Notebook.',
      'Chốt chắc hướng あげる/くれる/もらう và bảng kính ngữ bất quy tắc bên dưới, sau đó làm 1 phần bấm giờ hoặc xem lại Sổ lỗi sai.',
    ),
    href: '/exams',
    actionLabel: L('Open JLPT Exams', 'Mở Đề thi JLPT'),
  },
  {
    id: 'b5',
    slot: L('Block 5 · Evening (Stop by 22:00)', 'Khung 5 · Tối (Nghỉ trước 22:00)'),
    duration: L('45m', '45 phút'),
    title: L('Need-Review Sweep + Full Sleep', 'Quét lại mục Chưa thuộc + ngủ đủ giấc'),
    focus: L(
      'Turn on Need Review + Self-Test across Grammar, Kanji, and Vocab to clear remaining weak spots. Pack exam slip, pencils, eraser, watch, and sleep 7–8 hours.',
      'Bật lọc Chưa thuộc + Tự kiểm tra ở cả 3 mục để xử lý phần còn yếu. Chuẩn bị phiếu báo thi, bút chì, tẩy, đồng hồ rồi ngủ đủ 7–8 tiếng.',
    ),
  },
  {
    id: 'b6',
    slot: L('Block 6 · Exam Morning', 'Khung 6 · Sáng ngày thi'),
    duration: L('20m', '20 phút'),
    title: L('Light Warmup Only — No New Material', 'Khởi động nhẹ — không nhồi kiến thức mới'),
    focus: L(
      'Skim the Keigo table, 20 transitivity pairs, and your Exam-Morning Checklist below. Keep your head calm and trust the patterns you already drilled.',
      'Lướt nhanh bảng kính ngữ, 20 cặp tự-tha động từ và danh sách sáng ngày thi bên dưới. Giữ tâm lý bình tĩnh và tin vào các mẫu đã ôn.',
    ),
  },
]

interface GivingRow {
  plain: string
  plainKana: string
  keigoJa: string
  keigoKana: string
  keigoNote: string
  direction: string
  teForm: string
}

const GIVING_RECEIVING_ROWS: GivingRow[] = [
  {
    plain: 'あげる',
    plainKana: 'あげる',
    keigoJa: '差し上げる・やる',
    keigoKana: 'さしあげる・やる',
    keigoNote: L('humble / downward', 'khiêm nhường / cấp dưới'),
    direction: L(
      'I / we → someone (or A → B, never → me)',
      'Tôi / nhóm mình → người khác (không bao giờ → tôi)',
    ),
    teForm: L('〜てあげる: do a favor for someone', '〜てあげる: làm giúp ai đó'),
  },
  {
    plain: 'くれる',
    plainKana: 'くれる',
    keigoJa: 'くださる',
    keigoKana: 'くださる',
    keigoNote: L('honorific', 'tôn kính'),
    direction: L(
      'Someone → ME / my in-group (ALWAYS inward)',
      'Người khác → TÔI / người nhà (LUÔN hướng về mình)',
    ),
    teForm: L('〜てくれる: someone kindly does for me', '〜てくれる: ai đó làm giúp cho mình'),
  },
  {
    plain: 'もらう',
    plainKana: 'もらう',
    keigoJa: 'いただく',
    keigoKana: 'いただく',
    keigoNote: L('humble', 'khiêm nhường'),
    direction: L(
      'Subject (は/が) receives FROM giver (に/から)',
      'Chủ ngữ (は/が) nhận TỪ người cho (に/から)',
    ),
    teForm: L('〜てもらう: have/get someone to do for me', '〜てもらう: nhờ / được ai đó làm giúp'),
  },
]

interface KeigoPairRow {
  plain: string
  plainKana: string
  meaning: string
  sonkeigo: string
  sonkeigoKana: string
  kenjougo: string
  kenjougoKana: string
}

const KEIGO_IRREGULAR_ROWS: KeigoPairRow[] = [
  {
    plain: '行く・来る・いる',
    plainKana: 'いく・くる・いる',
    meaning: L('go / come / be', 'đi / đến / ở'),
    sonkeigo: 'いらっしゃる',
    sonkeigoKana: 'いらっしゃる',
    kenjougo: '参る・おる',
    kenjougoKana: 'まいる・おる',
  },
  {
    plain: '言う',
    plainKana: 'いう',
    meaning: L('say', 'nói'),
    sonkeigo: 'おっしゃる',
    sonkeigoKana: 'おっしゃる',
    kenjougo: '申す・申し上げる',
    kenjougoKana: 'もうす・もうしあげる',
  },
  {
    plain: '食べる・飲む',
    plainKana: 'たべる・のむ',
    meaning: L('eat / drink', 'ăn / uống'),
    sonkeigo: '召し上がる',
    sonkeigoKana: 'めしあがる',
    kenjougo: 'いただく',
    kenjougoKana: 'いただく',
  },
  {
    plain: '見る',
    plainKana: 'みる',
    meaning: L('see / look', 'xem / nhìn'),
    sonkeigo: 'ご覧になる',
    sonkeigoKana: 'ごらんになる',
    kenjougo: '拝見する',
    kenjougoKana: 'はいけんする',
  },
  {
    plain: 'する',
    plainKana: 'する',
    meaning: L('do', 'làm'),
    sonkeigo: 'なさる',
    sonkeigoKana: 'なさる',
    kenjougo: 'いたす',
    kenjougoKana: 'いたす',
  },
  {
    plain: '聞く・訪ねる',
    plainKana: 'きく・たずねる',
    meaning: L('ask / visit', 'hỏi / thăm'),
    sonkeigo: '—',
    sonkeigoKana: '',
    kenjougo: '伺う',
    kenjougoKana: 'うかがう',
  },
  {
    plain: '知っている',
    plainKana: 'しっている',
    meaning: L('know', 'biết'),
    sonkeigo: 'ご存じだ',
    sonkeigoKana: 'ごぞんじだ',
    kenjougo: '存じる・存じ上げる',
    kenjougoKana: 'ぞんじる・ぞんじあげる',
  },
  {
    plain: 'あげる',
    plainKana: 'あげる',
    meaning: L('give', 'tặng / cho'),
    sonkeigo: '—',
    sonkeigoKana: '',
    kenjougo: '差し上げる',
    kenjougoKana: 'さしあげる',
  },
  {
    plain: 'くれる',
    plainKana: 'くれる',
    meaning: L('give (to me)', 'cho (mình)'),
    sonkeigo: 'くださる',
    sonkeigoKana: 'くださる',
    kenjougo: '—',
    kenjougoKana: '',
  },
]

interface QuickTransitivityPair {
  id: string
  viKanji: string
  viKana: string
  vtKanji: string
  vtKana: string
  meaning: string
}

const TOP_N4_TRANSITIVITY_PAIRS: QuickTransitivityPair[] = [
  { id: 'open', viKanji: '開く', viKana: 'あく', vtKanji: '開ける', vtKana: 'あける', meaning: L('open (door/window)', 'mở (cửa)') },
  { id: 'close', viKanji: '閉まる', viKana: 'しまる', vtKanji: '閉める', vtKana: 'しめる', meaning: L('close / shut', 'đóng') },
  { id: 'turn-on', viKanji: 'つく', viKana: 'つく', vtKanji: 'つける', vtKana: 'つける', meaning: L('turn on (light/AC)', 'bật (đèn/điều hòa)') },
  { id: 'turn-off', viKanji: '消える', viKana: 'きえる', vtKanji: '消す', vtKana: 'けす', meaning: L('go out / turn off / erase', 'tắt / xóa') },
  { id: 'start', viKanji: '始まる', viKana: 'はじまる', vtKanji: '始める', vtKana: 'はじめる', meaning: L('begin / start', 'bắt đầu') },
  { id: 'end', viKanji: '終わる', viKana: 'おわる', vtKanji: '終える', vtKana: 'おえる', meaning: L('end / finish', 'kết thúc / hoàn thành') },
  { id: 'decide', viKanji: '決まる', viKana: 'きまる', vtKanji: '決める', vtKana: 'きめる', meaning: L('be decided / decide', 'được quyết định / quyết định') },
  { id: 'change', viKanji: '変わる', viKana: 'かわる', vtKanji: '変える', vtKana: 'かえる', meaning: L('change', 'thay đổi') },
  { id: 'drop', viKanji: '落ちる', viKana: 'おちる', vtKanji: '落とす', vtKana: 'おとす', meaning: L('fall / drop', 'rơi / làm rơi') },
  { id: 'break', viKanji: '壊れる', viKana: 'こわれる', vtKanji: '壊す', vtKana: 'こわす', meaning: L('break / be broken', 'hỏng / làm hỏng') },
  { id: 'dirty', viKanji: '汚れる', viKana: 'よごれる', vtKanji: '汚す', vtKana: 'よごす', meaning: L('get dirty / make dirty', 'bị bẩn / làm bẩn') },
  { id: 'line-up', viKanji: '並ぶ', viKana: 'ならぶ', vtKanji: '並べる', vtKana: 'ならべる', meaning: L('line up / arrange', 'xếp hàng / bày biện') },
  { id: 'gather', viKanji: '集まる', viKana: 'あつまる', vtKanji: '集める', vtKana: 'あつめる', meaning: L('gather / collect', 'tập trung / thu thập') },
  { id: 'find', viKanji: '見つかる', viKana: 'みつかる', vtKanji: '見つける', vtKana: 'みつける', meaning: L('be found / find', 'được tìm thấy / tìm thấy') },
  { id: 'deliver', viKanji: '届く', viKana: 'とどく', vtKanji: '届ける', vtKana: 'とどける', meaning: L('arrive / deliver', 'đến nơi / giao đến') },
  { id: 'remain', viKanji: '残る', viKana: 'のこる', vtKanji: '残す', vtKana: 'のこす', meaning: L('remain / leave behind', 'còn lại / để lại') },
  { id: 'grow', viKanji: '育つ', viKana: 'そだつ', vtKanji: '育てる', vtKana: 'そだてる', meaning: L('grow up / raise', 'lớn lên / nuôi dạy') },
  { id: 'increase', viKanji: '増える', viKana: 'ふえる', vtKanji: '増やす', vtKana: 'ふやす', meaning: L('increase', 'tăng lên / làm tăng') },
  { id: 'decrease', viKanji: '減る', viKana: 'へる', vtKanji: '減らす', vtKana: 'へらす', meaning: L('decrease / reduce', 'giảm đi / làm giảm') },
  { id: 'fall-down', viKanji: '倒れる', viKana: 'たおれる', vtKanji: '倒す', vtKana: 'たおす', meaning: L('collapse / knock down', 'đổ, ngã / làm đổ') },
]

function foldPattern(s: string): string {
  return normalizeQuery(s).replace(/[〜～・\s()（）/／]/g, '')
}

function GotItButton({
  checked,
  onToggle,
  compact = false,
}: {
  checked: boolean
  onToggle: () => void
  compact?: boolean
}) {
  return (
    <button
      type="button"
      aria-pressed={checked}
      onClick={onToggle}
      title={checked ? L('Mark as need review', 'Đánh dấu chưa thuộc') : L('Mark as got it', 'Đánh dấu đã thuộc')}
      className={cn(
        'inline-flex shrink-0 items-center justify-center gap-1 border font-mono text-xs transition-colors duration-100',
        compact ? 'size-7' : 'h-7 px-2',
        checked
          ? 'border-foreground bg-foreground text-background'
          : 'bg-background text-muted-foreground hover:border-foreground hover:text-foreground',
      )}
    >
      <Check className="size-3.5" />
      {!compact && <span>{checked ? L('Got It', 'Đã thuộc') : L('Check', 'Thuộc')}</span>}
    </button>
  )
}

function PeekMask({
  selfTest,
  masked,
  onToggle,
  label,
  children,
  className,
}: {
  selfTest: boolean
  masked: boolean
  onToggle: () => void
  label?: string
  children: React.ReactNode
  className?: string
}) {
  if (!masked) {
    return (
      <div
        onClick={selfTest ? onToggle : undefined}
        className={cn(selfTest && 'cursor-pointer', className)}
        title={selfTest ? L('Tap to hide again', 'Chạm để ẩn lại') : undefined}
      >
        {children}
      </div>
    )
  }
  return (
    <button
      type="button"
      onClick={onToggle}
      className={cn(
        'inline-flex items-center gap-1.5 border border-dashed px-2 py-0.5 text-left text-xs text-muted-foreground transition-colors duration-100 hover:border-foreground hover:text-foreground',
        className,
      )}
    >
      <Eye className="size-3 shrink-0" />
      <span>{label ?? L('Tap to reveal', 'Chạm để xem')}</span>
    </button>
  )
}

export function N4CramView({
  tab,
  query,
  onTabChange,
  onQueryChange,
}: {
  tab: CramTab
  query: string
  onTabChange: (tab: CramTab) => void
  onQueryChange: (q: string) => void
}) {
  const gloss = useGloss()
  const t = useT()
  const known = useN4CramKnown()

  const [grammar, setGrammar] = useState<GrammarEntry[] | null>(null)
  const [cramKanji, setCramKanji] = useState<N4CramData | null>(null)
  const [verbs, setVerbs] = useState<VerbEntry[] | null>(null)
  const [vocab, setVocab] = useState<VocabEntry[] | null>(null)
  const [critical, setCritical] = useState<CriticalRevisionData | null>(null)
  const [lexicon, setLexicon] = useState<ToriLexicon | null>(null)
  const [grammarIndex, setGrammarIndex] = useState<GrammarIndex | null>(null)
  const [transitivity, setTransitivity] = useState<TransitivityData | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [selfTest, setSelfTest] = useState(false)
  const [needReview, setNeedReview] = useState(false)
  const [peeked, setPeeked] = useState<Set<string>>(() => new Set())
  const [resetOpen, setResetOpen] = useState(false)

  const [grammarFilter, setGrammarFilter] = useState<GrammarFilter>('all')
  const [kanjiFilter, setKanjiFilter] = useState<KanjiFilter>('all')
  const [vocabFilter, setVocabFilter] = useState<VocabFilter>('all')
  const [katakanaFilter, setKatakanaFilter] = useState<KatakanaFilter>('all')

  const [grammarVisible, setGrammarVisible] = useState(GRAMMAR_PAGE)
  const [kanjiVisible, setKanjiVisible] = useState(KANJI_PAGE)
  const [vocabVisible, setVocabVisible] = useState(VOCAB_PAGE)
  const [katakanaVisible, setKatakanaVisible] = useState(KATAKANA_PAGE)

  useEffect(() => {
    let alive = true
    Promise.allSettled([
      loadGrammarLevel(4),
      loadN4Cram(),
      loadVerbLevel(4),
      loadVocabLevel(4),
      toriJson<CriticalRevisionData>('exams/critical-2026-12.json.gz'),
      loadLexicon(),
      loadGrammarIndex(),
    ]).then(([gRes, kRes, vRes, wRes, cRes, lRes, giRes]) => {
      if (!alive) return
      if (gRes.status === 'fulfilled') setGrammar(gRes.value)
      if (kRes.status === 'fulfilled') setCramKanji(kRes.value)
      if (vRes.status === 'fulfilled') setVerbs(vRes.value)
      if (wRes.status === 'fulfilled') setVocab(wRes.value)
      if (cRes.status === 'fulfilled') setCritical(cRes.value)
      if (lRes.status === 'fulfilled') setLexicon(lRes.value)
      if (giRes.status === 'fulfilled') setGrammarIndex(giRes.value)
      if (
        gRes.status === 'rejected' &&
        kRes.status === 'rejected' &&
        vRes.status === 'rejected' &&
        wRes.status === 'rejected'
      ) {
        setLoadError(
          L(
            'Could not load the N4 cram datasets. Check your connection or refresh the page.',
            'Không thể tải dữ liệu ôn tập N4. Hãy kiểm tra kết nối hoặc tải lại trang.',
          ),
        )
      }
    })
    return () => {
      alive = false
    }
  }, [])

  // Fetch optional transitivity notes only when visiting the Survival tab
  useEffect(() => {
    if (tab !== 'survival' || transitivity) return
    let alive = true
    toriJson<TransitivityData>('ref/transitivity.json.gz')
      .then((d) => {
        if (alive) setTransitivity(d)
      })
      .catch(() => {
        /* curated top-20 table renders cleanly without this */
      })
    return () => {
      alive = false
    }
  }, [tab, transitivity])

  const togglePeek = useCallback((key: string) => {
    setPeeked((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }, [])

  const toggleSelfTest = useCallback(() => {
    setSelfTest((prev) => {
      if (prev) setPeeked(new Set())
      return !prev
    })
  }, [])

  // --- Totals & progress instrument counts ---
  const grammarTotal = grammar?.length ?? 189
  const kanjiTotal = cramKanji?.kanji.length ?? 166
  const katakanaList = useMemo(() => cramKanji?.katakana ?? [], [cramKanji])
  const katakanaTotal = katakanaList.length
  const nonKataVocab = useMemo(
    () => (vocab ? vocab.filter((w) => !isPureKatakanaWord(w.kanji, w.kana)) : null),
    [vocab],
  )
  const vocabTotal = (verbs?.length ?? 0) + (nonKataVocab?.length ?? 0)

  const grammarDone = useMemo(() => countKnownByPrefix(known, 'g:'), [known])
  const kanjiDone = useMemo(() => countKnownByPrefix(known, 'k:'), [known])
  const vocabDone = useMemo(
    () => countKnownByPrefix(known, 'v:') + countKnownByPrefix(known, 'w:'),
    [known],
  )
  const katakanaDone = useMemo(() => countKnownByPrefix(known, 'kt:'), [known])
  const totalItems = grammarTotal + kanjiTotal + vocabTotal + katakanaTotal
  const totalDone = grammarDone + kanjiDone + vocabDone + katakanaDone
  const readinessPct = totalItems > 0 ? Math.min(100, Math.round((totalDone / totalItems) * 100)) : 0

  // --- High-yield grammar set (Critical S/A tier + Kotodori course grammar) ---
  const highYieldGrammar = useMemo(() => {
    const slugs = new Set<string>()
    const criticalSlugs = new Set<string>()
    const patterns = new Set<string>()

    if (lexicon) {
      for (const slug of Object.keys(lexicon.grammar)) slugs.add(slug)
    }
    if (critical) {
      for (const item of critical.grammar.items) {
        if (item.tier !== 'S' && item.tier !== 'A') continue
        if (item.grammarId && grammarIndex?.[item.grammarId]?.slug) {
          const s = grammarIndex[item.grammarId].slug!
          slugs.add(s)
          criticalSlugs.add(s)
        }
        const fp = foldPattern(item.pattern)
        if (fp) patterns.add(fp)
      }
    }
    return { slugs, criticalSlugs, patterns }
  }, [critical, grammarIndex, lexicon])

  const grammarChapters = useMemo(() => {
    const map = new Map<string, number>()
    if (!lexicon) return map
    for (const [slug, refs] of Object.entries(lexicon.grammar)) {
      const ch = refs[0]?.ch
      if (ch != null) map.set(slug, ch)
    }
    return map
  }, [lexicon])

  const isHighYieldGrammar = useCallback(
    (entry: GrammarEntry): boolean => {
      if (highYieldGrammar.slugs.has(entry.slug)) return true
      const ft = foldPattern(entry.title)
      const fk = foldPattern(entry.kana)
      return highYieldGrammar.patterns.has(ft) || highYieldGrammar.patterns.has(fk)
    },
    [highYieldGrammar],
  )

  const isCriticalSAGrammar = useCallback(
    (entry: GrammarEntry): boolean => {
      if (highYieldGrammar.criticalSlugs.has(entry.slug)) return true
      const ft = foldPattern(entry.title)
      const fk = foldPattern(entry.kana)
      return highYieldGrammar.patterns.has(ft) || highYieldGrammar.patterns.has(fk)
    },
    [highYieldGrammar],
  )

  // --- High-frequency kanji set (Critical tested + anchors) ---
  const highFreqKanjiChars = useMemo(() => {
    const set = new Set<string>()
    if (critical) {
      for (const k of critical.kanji.tested) set.add(k.char)
      for (const k of critical.kanji.anchors) set.add(k.char)
    }
    return set
  }, [critical])

  // --- Filtered lists ---
  const filteredGrammar = useMemo(() => {
    if (!grammar) return []
    let list = grammar
    if (grammarFilter === 'high-yield') {
      list = list.filter(isHighYieldGrammar)
    } else if (grammarFilter === 'pitfall') {
      list = list.filter((g) => g.pitfalls.length > 0)
    }
    if (needReview) {
      list = list.filter((g) => !known[`g:${g.slug}`])
    }
    const q = normalizeQuery(query)
    if (!q) return list
    const byRank = searchGrammar(list, q)
    if (byRank.length > 0) return byRank
    // Fallback foldVi substring check on meaning/pitfall for accentless Vietnamese queries
    const fq = foldVi(q)
    return list.filter(
      (g) =>
        foldVi(g.meaning).includes(fq) ||
        g.pitfalls.some((p) => foldVi(p).includes(fq)),
    )
  }, [grammar, grammarFilter, isHighYieldGrammar, needReview, known, query])

  const filteredKanji = useMemo(() => {
    if (!cramKanji) return []
    let list = cramKanji.kanji
    if (kanjiFilter === 'course') {
      list = list.filter((k) => k.ch != null && k.ch >= 15 && k.ch <= 33)
    } else if (kanjiFilter === 'high-freq') {
      list = list.filter((k) =>
        highFreqKanjiChars.size > 0 ? highFreqKanjiChars.has(k.char) : k.words.length >= 2,
      )
    }
    if (needReview) {
      list = list.filter((k) => !known[`k:${k.char}`])
    }
    const q = normalizeQuery(query)
    if (!q) return list
    const fq = foldVi(q)
    const qKana = toHiragana(q)
    return list.filter((k) => {
      if (k.char.includes(q)) return true
      if (k.on.some((r) => toHiragana(r).includes(qKana) || r.includes(q))) return true
      if (k.kun.some((r) => toHiragana(r).includes(qKana) || r.includes(q))) return true
      if (gloss === 'vi') {
        if (k.hv && foldVi(k.hv).includes(fq)) return true
        if (foldVi(k.vi).includes(fq)) return true
      } else if (k.en.toLowerCase().includes(q)) {
        return true
      }
      return k.words.some((w) => {
        if (w.kanji.includes(q) || toHiragana(w.kana).includes(qKana)) return true
        const meaning = gloss === 'vi' && w.vi ? w.vi : w.en
        return foldVi(meaning).includes(fq)
      })
    })
  }, [cramKanji, kanjiFilter, highFreqKanjiChars, needReview, known, query, gloss])

  const allVocabRows = useMemo<CramVocabRow[]>(() => {
    if (!verbs && !nonKataVocab) return []
    const rows: CramVocabRow[] = []
    if (verbs) {
      for (const word of verbs) rows.push({ kind: 'verb', key: `v:${word.id}`, word })
    }
    if (nonKataVocab) {
      for (const word of nonKataVocab) rows.push({ kind: 'vocab', key: `w:${word.id}`, word })
    }
    return rows
  }, [verbs, nonKataVocab])

  const filteredKatakana = useMemo<N4CramKatakanaItem[]>(() => {
    let list = katakanaList
    if (katakanaFilter === 'traps') {
      list = list.filter((k) => Boolean(k.lang))
    } else if (katakanaFilter === 'cognates') {
      list = list.filter((k) => !k.lang)
    }
    if (needReview) {
      list = list.filter((k) => !known[`kt:${k.kata}`])
    }
    const q = normalizeQuery(query)
    if (!q) return list
    const fq = foldVi(q)
    const qHira = toHiragana(q)
    return list.filter((k) => {
      if (k.kata.includes(q) || toHiragana(k.kata).includes(qHira)) return true
      if (k.origin.toLowerCase().includes(q.toLowerCase())) return true
      if (k.lang && k.lang.toLowerCase().includes(q.toLowerCase())) return true
      const m = gloss === 'vi' ? k.vi : k.en
      return foldVi(m).includes(fq)
    })
  }, [katakanaList, katakanaFilter, needReview, known, query, gloss])

  const filteredVocab = useMemo(() => {
    let list = allVocabRows
    if (vocabFilter === 'verbs') {
      list = list.filter((r) => r.kind === 'verb')
    } else if (vocabFilter === 'adj') {
      list = list.filter((r) => r.kind === 'vocab' && ADJ_POS.has(r.word.pos))
    } else if (vocabFilter === 'adv') {
      list = list.filter((r) => r.kind === 'vocab' && ADV_CONJ_POS.has(r.word.pos))
    } else if (vocabFilter === 'noun') {
      list = list.filter(
        (r) =>
          r.kind === 'vocab' && !ADJ_POS.has(r.word.pos) && !ADV_CONJ_POS.has(r.word.pos),
      )
    } else if (vocabFilter === 'course') {
      list = list.filter((r) => r.word.ch != null)
    }
    if (needReview) {
      list = list.filter((r) => !known[r.key])
    }
    const q = normalizeQuery(query)
    if (!q) return list

    const wordsOnly = list.map((r) => r.word)
    const matched = searchWords(wordsOnly, q)
    if (matched.length > 0) {
      const map = new Map<string, CramVocabRow>()
      for (const r of list) map.set(`${r.kind}:${r.word.id}`, r)
      const out: CramVocabRow[] = []
      for (const w of matched) {
        const hit = map.get(`verb:${w.id}`) ?? map.get(`vocab:${w.id}`)
        if (hit) out.push(hit)
      }
      return out
    }
    const fq = foldVi(q)
    return list.filter((r) => {
      const m = gloss === 'vi' && r.word.vi ? r.word.vi : r.word.gloss.join(' ')
      return foldVi(m).includes(fq)
    })
  }, [allVocabRows, vocabFilter, needReview, known, query, gloss])

  const handleJumpFromSurvival = useCallback(
    (target: CramTab) => {
      if (target === 'grammar') setGrammarFilter('high-yield')
      onTabChange(target)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    },
    [onTabChange],
  )

  return (
    <div className="min-w-0 space-y-4">
      {/* Top Progress Instrument Panel */}
      <section
        aria-label={L('1-Day Cram Readiness', 'Tiến độ ôn cấp tốc 1 ngày')}
        className="min-w-0 space-y-3 border bg-card p-3.5 sm:p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="font-mono text-[11px] tracking-widest text-muted-foreground uppercase">
              {L('JLPT N4 · 1-Day Cram Readiness', 'JLPT N4 · Tiến độ ôn cấp tốc 1 ngày')}
            </div>
            <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="font-mono text-xl font-semibold">{readinessPct}%</span>
              <span className="font-mono text-xs text-muted-foreground">
                {totalDone}/{totalItems} {L('checked off', 'đã nắm chắc')}
              </span>
            </div>
          </div>

          {totalDone > 0 && (
            <Dialog open={resetOpen} onOpenChange={setResetOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs">
                  <RotateCcw className="size-3.5" />
                  {L('Reset Progress', 'Đặt lại tiến độ')}
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>{L('Reset 1-Day Cram Progress?', 'Đặt lại tiến độ ôn cấp tốc?')}</DialogTitle>
                  <DialogDescription>
                    {L(
                      `This clears all ${totalDone} checked Grammar, Kanji, and Vocab marks on this cram sheet.`,
                      `Thao tác này sẽ xóa toàn bộ ${totalDone} dấu đã thuộc ở Ngữ pháp, Kanji và Từ vựng trong bảng ôn này.`,
                    )}
                  </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                  <DialogClose asChild>
                    <Button variant="outline">{L('Cancel', 'Hủy')}</Button>
                  </DialogClose>
                  <Button
                    onClick={() => {
                      resetN4CramState()
                      setResetOpen(false)
                    }}
                  >
                    {L('Reset All', 'Xóa tất cả')}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          )}
        </div>

        <div
          className="h-2.5 overflow-hidden border bg-muted"
          role="progressbar"
          aria-valuenow={readinessPct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="meter h-full w-full origin-left bg-primary transition-transform duration-150 ease-snap"
            style={{ transform: `scaleX(${readinessPct / 100})` }}
          />
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-muted-foreground">
          <button
            type="button"
            onClick={() => onTabChange('grammar')}
            className={cn(
              'transition-colors duration-100 hover:text-foreground',
              tab === 'grammar' && 'font-semibold text-foreground underline underline-offset-2',
            )}
          >
            {L('Grammar', 'Ngữ pháp')} {grammarDone}/{grammarTotal}
          </button>
          <span aria-hidden>·</span>
          <button
            type="button"
            onClick={() => onTabChange('kanji')}
            className={cn(
              'transition-colors duration-100 hover:text-foreground',
              tab === 'kanji' && 'font-semibold text-foreground underline underline-offset-2',
            )}
          >
            Kanji {kanjiDone}/{kanjiTotal}
          </button>
          <span aria-hidden>·</span>
          <button
            type="button"
            onClick={() => onTabChange('vocab')}
            className={cn(
              'transition-colors duration-100 hover:text-foreground',
              tab === 'vocab' && 'font-semibold text-foreground underline underline-offset-2',
            )}
          >
            {L('Vocab', 'Từ vựng')} {vocabDone}/{vocabTotal || '…'}
          </button>
          <span aria-hidden>·</span>
          <button
            type="button"
            onClick={() => onTabChange('katakana')}
            className={cn(
              'transition-colors duration-100 hover:text-foreground',
              tab === 'katakana' && 'font-semibold text-foreground underline underline-offset-2',
            )}
          >
            Katakana {katakanaDone}/{katakanaTotal || '…'}
          </button>
        </div>
      </section>

      {/* Sticky Cram Toolbar */}
      <div className="sticky top-12 z-20 min-w-0 space-y-2.5 border bg-background p-3">
        <SegmentedTabs
          className="flex w-full max-w-full flex-wrap sm:w-fit"
          aria-label={L('N4 Cram Sections', 'Các phần ôn cấp tốc N4')}
        >
          <SegmentedTab
            active={tab === 'grammar'}
            onClick={() => onTabChange('grammar')}
            className="h-auto min-h-8 flex-1 px-2 py-1.5 text-xs whitespace-nowrap sm:flex-none sm:px-2.5 sm:text-sm"
          >
            {L('Grammar', 'Ngữ pháp')}
          </SegmentedTab>
          <SegmentedTab
            active={tab === 'kanji'}
            onClick={() => onTabChange('kanji')}
            className="h-auto min-h-8 flex-1 px-2 py-1.5 text-xs whitespace-nowrap sm:flex-none sm:px-2.5 sm:text-sm"
          >
            Kanji
          </SegmentedTab>
          <SegmentedTab
            active={tab === 'vocab'}
            onClick={() => onTabChange('vocab')}
            className="h-auto min-h-8 flex-1 px-2 py-1.5 text-xs whitespace-nowrap sm:flex-none sm:px-2.5 sm:text-sm"
          >
            {L('Vocab', 'Từ vựng')}
          </SegmentedTab>
          <SegmentedTab
            active={tab === 'katakana'}
            onClick={() => onTabChange('katakana')}
            className="h-auto min-h-8 flex-1 px-2 py-1.5 text-xs whitespace-nowrap sm:flex-none sm:px-2.5 sm:text-sm"
          >
            Katakana
          </SegmentedTab>
          <SegmentedTab
            active={tab === 'survival'}
            onClick={() => onTabChange('survival')}
            className="h-auto min-h-8 flex-1 px-2 py-1.5 text-xs whitespace-nowrap sm:flex-none sm:px-2.5 sm:text-sm"
          >
            {L('Survival', 'Cấp tốc')}
          </SegmentedTab>
        </SegmentedTabs>

        <div className="flex flex-wrap items-center gap-2">
          <div className="min-w-0 flex-1 basis-full sm:basis-48">
            <SearchBox
              value={query}
              onChange={(next) => {
                onQueryChange(next)
                setGrammarVisible(GRAMMAR_PAGE)
                setKanjiVisible(KANJI_PAGE)
                setVocabVisible(VOCAB_PAGE)
                setKatakanaVisible(KATAKANA_PAGE)
              }}
              placeholder={
                tab === 'kanji'
                  ? L(
                      'Search kanji, reading, or meaning…',
                      'Tìm Kanji, Hán Việt, âm đọc hoặc nghĩa…',
                    )
                  : tab === 'katakana'
                    ? L(
                        'Search Katakana, source word, or meaning…',
                        'Tìm Katakana, từ gốc nước ngoài hoặc nghĩa…',
                      )
                    : tab === 'survival'
                      ? L('Filter showdowns or verb pairs…', 'Lọc cặp dễ nhầm hoặc tự-tha động từ…')
                      : L(
                          'Search Japanese, kana, romaji, or meaning…',
                          'Tìm tiếng Nhật, kana, romaji hoặc tiếng Việt…',
                        )
              }
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Chip
              active={selfTest}
              onClick={toggleSelfTest}
              className="inline-flex h-auto min-h-8 items-center gap-1.5 px-2.5 py-1"
              title={L(
                'Hide meanings & readings for active recall; tap any item to peek',
                'Ẩn nghĩa & cách đọc để tự kiểm tra; chạm từng mục để xem đáp án',
              )}
            >
              {selfTest ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
              <span>{L('Self-Test', 'Tự kiểm tra')}</span>
            </Chip>

            {tab !== 'survival' && (
              <Chip
                active={needReview}
                onClick={() => {
                  setNeedReview((v) => !v)
                  setGrammarVisible(GRAMMAR_PAGE)
                  setKanjiVisible(KANJI_PAGE)
                  setVocabVisible(VOCAB_PAGE)
                  setKatakanaVisible(KATAKANA_PAGE)
                }}
                className="h-auto min-h-8 px-2.5 py-1"
                title={L(
                  'Hide items you already marked Got It',
                  'Ẩn những mục đã đánh dấu Đã thuộc',
                )}
              >
                {L('Need Review', 'Chưa thuộc')}
              </Chip>
            )}
          </div>
        </div>
      </div>

      {loadError && (
        <div className="border bg-card p-4 text-sm text-muted-foreground">{loadError}</div>
      )}

      {/* TAB 1 — GRAMMAR */}
      {tab === 'grammar' && (
        <section className="min-w-0 space-y-3" aria-label={L('N4 Grammar Cram', 'Ôn ngữ pháp N4')}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['all', L(`All N4 (${grammarTotal})`, `Tất cả N4 (${grammarTotal})`)],
                  ['high-yield', L('High-Yield Exam', 'Trọng tâm thi')],
                  ['pitfall', L('Has Pitfall', 'Có bẫy dễ nhầm')],
                ] as const
              ).map(([id, label]) => (
                <Chip
                  key={id}
                  active={grammarFilter === id}
                  onClick={() => {
                    setGrammarFilter(id)
                    setGrammarVisible(GRAMMAR_PAGE)
                  }}
                  className="h-auto min-h-7 py-1"
                >
                  {label}
                </Chip>
              ))}
            </div>
            <span className="font-mono text-xs text-muted-foreground">
              {L(`${filteredGrammar.length} patterns`, `${filteredGrammar.length} mẫu`)}
            </span>
          </div>

          {!grammar ? (
            <LoadingPanel />
          ) : filteredGrammar.length === 0 ? (
            <EmptyPanel />
          ) : (
            <>
              <div className="space-y-3">
                {filteredGrammar.slice(0, grammarVisible).map((entry) => {
                  const key = `g:${entry.slug}`
                  return (
                    <GrammarCramCard
                      key={entry.slug}
                      entry={entry}
                      checked={Boolean(known[key])}
                      selfTest={selfTest}
                      masked={selfTest && !peeked.has(key)}
                      isCriticalSA={isCriticalSAGrammar(entry)}
                      chapter={grammarChapters.get(entry.slug)}
                      onToggleKnown={() => toggleN4CramKnown(key)}
                      onTogglePeek={() => togglePeek(key)}
                    />
                  )
                })}
              </div>
              {filteredGrammar.length > grammarVisible && (
                <ShowMoreBar
                  shown={grammarVisible}
                  total={filteredGrammar.length}
                  step={GRAMMAR_PAGE}
                  onMore={() => setGrammarVisible((n) => n + GRAMMAR_PAGE)}
                />
              )}
            </>
          )}
        </section>
      )}

      {/* TAB 2 — KANJI */}
      {tab === 'kanji' && (
        <section className="min-w-0 space-y-3" aria-label={L('N4 Kanji Cram', 'Ôn Kanji N4')}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['all', L(`All (${kanjiTotal})`, `Tất cả (${kanjiTotal})`)],
                  ['course', L('Course Ch. 15–33', 'Giáo trình Bài 15–33')],
                  ['high-freq', L('High Frequency', 'Hay ra thi')],
                ] as const
              ).map(([id, label]) => (
                <Chip
                  key={id}
                  active={kanjiFilter === id}
                  onClick={() => {
                    setKanjiFilter(id)
                    setKanjiVisible(KANJI_PAGE)
                  }}
                  className="h-auto min-h-7 py-1"
                >
                  {label}
                </Chip>
              ))}
            </div>
            <span className="font-mono text-xs text-muted-foreground">
              {L(`${filteredKanji.length} kanji`, `${filteredKanji.length} chữ`)}
            </span>
          </div>

          {!cramKanji ? (
            <LoadingPanel />
          ) : filteredKanji.length === 0 ? (
            <EmptyPanel />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                {filteredKanji.slice(0, kanjiVisible).map((item) => {
                  const key = `k:${item.char}`
                  return (
                    <KanjiCramCard
                      key={item.char}
                      item={item}
                      checked={Boolean(known[key])}
                      selfTest={selfTest}
                      masked={selfTest && !peeked.has(key)}
                      onToggleKnown={() => toggleN4CramKnown(key)}
                      onTogglePeek={() => togglePeek(key)}
                    />
                  )
                })}
              </div>
              {filteredKanji.length > kanjiVisible && (
                <ShowMoreBar
                  shown={kanjiVisible}
                  total={filteredKanji.length}
                  step={KANJI_PAGE}
                  onMore={() => setKanjiVisible((n) => n + KANJI_PAGE)}
                />
              )}
            </>
          )}
        </section>
      )}

      {/* TAB 3 — VOCAB & VERBS */}
      {tab === 'vocab' && (
        <section
          className="min-w-0 space-y-3"
          aria-label={L('N4 Vocabulary & Verbs Cram', 'Ôn từ vựng & động từ N4')}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['all', L('All', 'Tất cả')],
                  ['verbs', L('Verbs', 'Động từ')],
                  ['adj', L('Adjectives', 'Tính từ')],
                  ['adv', L('Adverbs & Conj.', 'Trạng & liên từ')],
                  ['noun', L('Nouns & Other', 'Danh từ & khác')],
                  ['course', L('Course Words', 'Từ giáo trình')],
                ] as const
              ).map(([id, label]) => (
                <Chip
                  key={id}
                  active={vocabFilter === id}
                  onClick={() => {
                    setVocabFilter(id)
                    setVocabVisible(VOCAB_PAGE)
                  }}
                  className="h-auto min-h-7 py-1"
                >
                  {label}
                </Chip>
              ))}
            </div>
            <span className="font-mono text-xs text-muted-foreground">
              {L(`${filteredVocab.length} words`, `${filteredVocab.length} từ`)}
            </span>
          </div>

          {!verbs && !vocab ? (
            <LoadingPanel />
          ) : filteredVocab.length === 0 ? (
            <EmptyPanel />
          ) : (
            <>
              <ul className="divide-y border bg-card">
                {filteredVocab.slice(0, vocabVisible).map((row) => (
                  <VocabCramRow
                    key={row.key}
                    row={row}
                    checked={Boolean(known[row.key])}
                    selfTest={selfTest}
                    masked={selfTest && !peeked.has(row.key)}
                    onToggleKnown={() => toggleN4CramKnown(row.key)}
                    onTogglePeek={() => togglePeek(row.key)}
                  />
                ))}
              </ul>
              {filteredVocab.length > vocabVisible && (
                <ShowMoreBar
                  shown={vocabVisible}
                  total={filteredVocab.length}
                  step={VOCAB_PAGE}
                  onMore={() => setVocabVisible((n) => n + VOCAB_PAGE)}
                />
              )}
            </>
          )}
        </section>
      )}

      {/* TAB 4 — KATAKANA LOANWORDS (SPLIT COLUMNS: KATAKANA | SOURCE WORD | MEANING) */}
      {tab === 'katakana' && (
        <section
          className="min-w-0 space-y-3"
          aria-label={L('N4 Katakana Loanwords', 'Từ vựng Katakana N4')}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['all', L(`All (${katakanaTotal})`, `Tất cả (${katakanaTotal})`)],
                  ['traps', L('Wasei & Non-English (DE/NL/PT/FR)', 'Từ viết tắt & ngoài tiếng Anh')],
                  ['cognates', L('English Cognates', 'Gốc tiếng Anh')],
                ] as const
              ).map(([id, label]) => (
                <Chip
                  key={id}
                  active={katakanaFilter === id}
                  onClick={() => {
                    setKatakanaFilter(id)
                    setKatakanaVisible(KATAKANA_PAGE)
                  }}
                  className="h-auto min-h-7 py-1"
                >
                  {label}
                </Chip>
              ))}
            </div>
            <span className="font-mono text-xs text-muted-foreground">
              {L(`${filteredKatakana.length} words`, `${filteredKatakana.length} từ`)}
            </span>
          </div>

          {!cramKanji ? (
            <LoadingPanel />
          ) : filteredKatakana.length === 0 ? (
            <EmptyPanel />
          ) : (
            <>
              <div className="overflow-x-auto border bg-card">
                <table className="w-full min-w-[21rem] border-collapse text-sm">
                  <thead>
                    <tr className="border-b bg-muted/40 text-left font-mono text-[11px] text-muted-foreground uppercase">
                      <th className="w-9 px-2 py-2 text-center">
                        <span className="sr-only">{L('Done', 'Xong')}</span>✓
                      </th>
                      <th className="px-2.5 py-2">{L('Katakana', 'Katakana')}</th>
                      <th className="px-2.5 py-2">{L('Source Word', 'Từ gốc (EN / Ngoại lai)')}</th>
                      <th className="px-2.5 py-2">{L('Meaning', 'Nghĩa')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {filteredKatakana.slice(0, katakanaVisible).map((item) => {
                      const key = `kt:${item.kata}`
                      const checked = Boolean(known[key])
                      const masked = selfTest && !peeked.has(key)
                      const meaning = gloss === 'vi' ? item.vi : item.en
                      return (
                        <tr
                          key={item.kata}
                          className={cn(
                            'transition-opacity duration-100 hover:bg-muted/30',
                            checked && 'opacity-60',
                          )}
                        >
                          <td className="px-2 py-2 text-center align-middle">
                            <GotItButton
                              checked={checked}
                              onToggle={() => toggleN4CramKnown(key)}
                              compact
                            />
                          </td>
                          <td className="px-2.5 py-2 align-middle font-medium whitespace-nowrap">
                            {item.id ? (
                              <EntityPreview
                                target={{ kind: 'vocab', id: item.id }}
                                disabled={selfTest}
                              >
                                <Link
                                  to="/vocab/$wordId"
                                  params={{ wordId: item.id }}
                                  lang="ja"
                                  className="text-base hover:underline"
                                >
                                  {item.kata}
                                </Link>
                              </EntityPreview>
                            ) : (
                              <span lang="ja" className="text-base">
                                {item.kata}
                              </span>
                            )}
                          </td>
                          <td className="px-2.5 py-2 align-middle">
                            {masked ? (
                              <button
                                type="button"
                                onClick={() => togglePeek(key)}
                                className="border border-dashed px-2 py-0.5 font-mono text-[11px] text-muted-foreground hover:text-foreground"
                              >
                                {L('Tap to peek', 'Chạm để xem')}
                              </button>
                            ) : (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-mono text-xs font-medium text-foreground">
                                  {item.origin}
                                </span>
                                {item.lang && (
                                  <Badge variant="outline" className="px-1 py-0 font-mono text-[10px]">
                                    {item.lang}
                                  </Badge>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="px-2.5 py-2 align-middle text-muted-foreground">
                            {masked ? (
                              <button
                                type="button"
                                onClick={() => togglePeek(key)}
                                className="text-xs underline-offset-2 hover:underline"
                              >
                                •••
                              </button>
                            ) : (
                              <span className="break-words">{meaning}</span>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              {filteredKatakana.length > katakanaVisible && (
                <ShowMoreBar
                  shown={katakanaVisible}
                  total={filteredKatakana.length}
                  step={KATAKANA_PAGE}
                  onMore={() => setKatakanaVisible((n) => n + KATAKANA_PAGE)}
                />
              )}
            </>
          )}
        </section>
      )}

      {/* TAB 5 — 1-DAY EXAM SURVIVAL KIT */}
      {tab === 'survival' && (
        <SurvivalKitTab
          critical={critical}
          transitivity={transitivity}
          query={query}
          selfTest={selfTest}
          peeked={peeked}
          onTogglePeek={togglePeek}
          onJumpTab={handleJumpFromSurvival}
          t={t}
        />
      )}
    </div>
  )
}

const GrammarCramCard = memo(function GrammarCramCard({
  entry,
  checked,
  selfTest,
  masked,
  isCriticalSA,
  chapter,
  onToggleKnown,
  onTogglePeek,
}: {
  entry: GrammarEntry
  checked: boolean
  selfTest: boolean
  masked: boolean
  isCriticalSA: boolean
  chapter?: number
  onToggleKnown: () => void
  onTogglePeek: () => void
}) {
  const translateExample = useExampleGloss()
  const firstExample = entry.examples[0]
  const firstPitfall = entry.pitfalls[0]

  return (
    <article
      className={cn(
        'min-w-0 space-y-2.5 border bg-card p-3.5 transition-opacity duration-100',
        checked && 'opacity-65',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <EntityPreview
              target={{ kind: 'grammar', slug: entry.slug, prefill: entry }}
              disabled={selfTest}
            >
              <Link
                to="/grammar/$slug"
                params={{ slug: entry.slug }}
                lang="ja"
                className="text-lg font-semibold break-words hover:underline"
              >
                {entry.title}
              </Link>
            </EntityPreview>
            {isCriticalSA && (
              <Badge variant="secondary" className="font-mono text-[11px]">
                {L('Exam S/A', 'Trọng tâm')}
              </Badge>
            )}
            {chapter != null && (
              <Badge variant="outline" className="font-mono text-[11px]">
                {L(`Ch.${chapter}`, `B.${chapter}`)}
              </Badge>
            )}
          </div>
          {entry.kana && entry.kana !== entry.title && (
            <div lang="ja" className="text-xs text-muted-foreground">
              {entry.kana}
            </div>
          )}
        </div>
        <GotItButton checked={checked} onToggle={onToggleKnown} />
      </div>

      <GrammarStructure structure={entry.structure} />

      <PeekMask
        selfTest={selfTest}
        masked={masked}
        onToggle={onTogglePeek}
        label={L('Tap to reveal meaning & translation', 'Chạm để xem nghĩa & dịch câu')}
      >
        <p className="text-sm font-medium leading-relaxed">{entry.meaning}</p>
      </PeekMask>

      {firstPitfall && (
        <div className="border-l-2 border-foreground bg-muted/40 px-2.5 py-1.5 text-xs leading-relaxed text-muted-foreground">
          <span className="font-semibold text-foreground">{L('Watch out: ', 'Bẫy dễ nhầm: ')}</span>
          {firstPitfall}
        </div>
      )}

      {firstExample && (
        <div className="space-y-1 border bg-muted/20 px-3 py-2">
          <p className="text-base leading-loose break-words">
            <ExampleJa example={firstExample} />
            <ParseSentenceLink ja={firstExample.ja} />
          </p>
          {!masked && (
            <p className="text-xs leading-relaxed text-muted-foreground">
              {translateExample(firstExample)}
            </p>
          )}
        </div>
      )}
    </article>
  )
})

const KanjiCramCard = memo(function KanjiCramCard({
  item,
  checked,
  selfTest,
  masked,
  onToggleKnown,
  onTogglePeek,
}: {
  item: N4CramKanjiItem
  checked: boolean
  selfTest: boolean
  masked: boolean
  onToggleKnown: () => void
  onTogglePeek: () => void
}) {
  const gloss = useGloss()
  const meaning = gloss === 'vi' ? item.vi || item.en : item.en
  const sampleTranslation = item.sample
    ? gloss === 'vi' && item.sample.vi
      ? item.sample.vi
      : item.sample.en
    : ''

  return (
    <article
      className={cn(
        'flex min-w-0 flex-col justify-between gap-3 border bg-card p-3.5 transition-opacity duration-100',
        checked && 'opacity-65',
      )}
    >
      <div className="space-y-3">
        <div className="flex items-start gap-3">
          <EntityPreview target={{ kind: 'kanji', char: item.char }} disabled={selfTest}>
            <Link
              to="/kanji/$char"
              params={{ char: item.char }}
              lang="ja"
              className="flex size-14 shrink-0 items-center justify-center border bg-muted/30 text-4xl font-semibold transition-colors duration-100 hover:bg-muted"
            >
              {item.char}
            </Link>
          </EntityPreview>

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {/* STRICT: Hán Việt is ONLY shown in Vietnamese mode */}
              {gloss === 'vi' && item.hv && !masked && (
                <Badge variant="secondary" className="font-mono text-xs font-semibold uppercase">
                  {item.hv}
                </Badge>
              )}
              <span className="font-mono text-[11px] text-muted-foreground">
                {L(`${item.strokes}st`, `${item.strokes} nét`)}
              </span>
              {item.ch != null && (
                <Badge variant="outline" className="font-mono text-[11px]">
                  {L(`Ch.${item.ch}`, `B.${item.ch}`)}
                </Badge>
              )}
            </div>

            <PeekMask
              selfTest={selfTest}
              masked={masked}
              onToggle={onTogglePeek}
              label={L('Tap to reveal meaning & readings', 'Chạm để xem nghĩa, Hán Việt & âm đọc')}
            >
              <div className="space-y-1">
                <p className="text-sm font-medium leading-snug break-words">{meaning}</p>
                <div className="space-y-0.5 text-xs text-muted-foreground">
                  {item.on.length > 0 && (
                    <div className="break-words">
                      <span lang="ja" className="mr-1 font-medium text-foreground">
                        音
                      </span>
                      <span lang="ja">{item.on.join('・')}</span>
                    </div>
                  )}
                  {item.kun.length > 0 && (
                    <div className="break-words">
                      <span lang="ja" className="mr-1 font-medium text-foreground">
                        訓
                      </span>
                      <span lang="ja">{item.kun.join('・')}</span>
                    </div>
                  )}
                </div>
              </div>
            </PeekMask>
          </div>

          <GotItButton checked={checked} onToggle={onToggleKnown} compact />
        </div>

        {/* Key N4 Words Row */}
        {item.words.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {item.words.map((w) => {
              const wMeaning = gloss === 'vi' && w.vi ? w.vi : w.en
              const inner = (
                <>
                  <Furigana segments={w.furigana} className="font-medium text-foreground" />
                  {!masked && wMeaning && (
                    <span className="text-muted-foreground"> · {wMeaning}</span>
                  )}
                </>
              )
              const cls =
                'inline-flex max-w-full flex-wrap items-baseline gap-x-1 border bg-muted/20 px-2 py-1 text-xs leading-relaxed transition-colors duration-100 hover:border-foreground'
              return w.isVerb ? (
                <EntityPreview
                  key={`v-${w.id}`}
                  target={{ kind: 'verb', id: w.id }}
                  disabled={selfTest}
                >
                  <Link
                    to="/verbs/$verbId"
                    params={{ verbId: w.id }}
                    className={cls}
                  >
                    {inner}
                  </Link>
                </EntityPreview>
              ) : (
                <EntityPreview
                  key={`w-${w.id}`}
                  target={{ kind: 'vocab', id: w.id }}
                  disabled={selfTest}
                >
                  <Link
                    to="/vocab/$wordId"
                    params={{ wordId: w.id }}
                    className={cls}
                  >
                    {inner}
                  </Link>
                </EntityPreview>
              )
            })}
          </div>
        )}
      </div>

      {/* Short Sample Sentence with Furigana */}
      {item.sample && (
        <div className="space-y-1 border bg-muted/20 px-3 py-2">
          <p className="text-sm leading-loose break-words">
            <ExampleJa example={item.sample} />
            <ParseSentenceLink ja={item.sample.ja} />
          </p>
          {!masked && sampleTranslation && (
            <p className="text-xs leading-relaxed text-muted-foreground">{sampleTranslation}</p>
          )}
        </div>
      )}
    </article>
  )
})

const VocabCramRow = memo(function VocabCramRow({
  row,
  checked,
  selfTest,
  masked,
  onToggleKnown,
  onTogglePeek,
}: {
  row: CramVocabRow
  checked: boolean
  selfTest: boolean
  masked: boolean
  onToggleKnown: () => void
  onTogglePeek: () => void
}) {
  const getWordGloss = useWordGloss()
  const meaning = getWordGloss(row.word)
  const posLabel = row.kind === 'verb' ? L('Verb', 'Động từ') : POS_LABELS[row.word.pos]

  return (
    <li
      className={cn(
        'flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1.5 px-3 py-2.5 transition-opacity duration-100 sm:flex-nowrap',
        checked && 'opacity-60',
      )}
    >
      <GotItButton checked={checked} onToggle={onToggleKnown} compact />

      <div className="flex min-w-0 items-baseline gap-2 sm:w-52 sm:shrink-0">
        {row.kind === 'verb' ? (
          <EntityPreview
            target={{ kind: 'verb', id: row.word.id, prefill: row.word }}
            disabled={selfTest}
          >
            <Link
              to="/verbs/$verbId"
              params={{ verbId: row.word.id }}
              className="text-base font-medium leading-loose hover:underline"
            >
              <Furigana segments={row.word.furigana} />
            </Link>
          </EntityPreview>
        ) : (
          <EntityPreview
            target={{ kind: 'vocab', id: row.word.id, prefill: row.word }}
            disabled={selfTest}
          >
            <Link
              to="/vocab/$wordId"
              params={{ wordId: row.word.id }}
              className="text-base font-medium leading-loose hover:underline"
            >
              <Furigana segments={row.word.furigana} />
            </Link>
          </EntityPreview>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <Badge variant="outline" className="px-1.5 font-mono text-[11px] font-normal text-muted-foreground">
          {posLabel}
        </Badge>
        {row.word.ch != null && (
          <Badge variant="outline" className="px-1.5 font-mono text-[11px] font-normal text-muted-foreground">
            {L(`Ch.${row.word.ch}`, `B.${row.word.ch}`)}
          </Badge>
        )}
      </div>

      <div className="min-w-0 flex-1 basis-full text-sm text-muted-foreground sm:basis-auto">
        <PeekMask selfTest={selfTest} masked={masked} onToggle={onTogglePeek}>
          <span className="break-words">{meaning}</span>
        </PeekMask>
      </div>
    </li>
  )
})

function SurvivalKitTab({
  critical,
  transitivity,
  query,
  selfTest,
  peeked,
  onTogglePeek,
  onJumpTab,
  t,
}: {
  critical: CriticalRevisionData | null
  transitivity: TransitivityData | null
  query: string
  selfTest: boolean
  peeked: Set<string>
  onTogglePeek: (key: string) => void
  onJumpTab: (tab: CramTab) => void
  t: (text: { en: string; vi: string } | undefined | null) => string
}) {
  const { completedTasks, toggleTask } = useExamStore((s) => s)
  const q = foldVi(normalizeQuery(query))

  const showdowns = useMemo(() => {
    const list = critical?.grammar.showdowns ?? []
    if (!q) return list
    return list.filter((s) => {
      const hay = [
        s.title.en,
        s.title.vi,
        s.examRule.en,
        s.examRule.vi,
        ...s.entries.flatMap((e) => [e.form, e.rule.en, e.rule.vi, e.exampleJa]),
      ].join(' ')
      return foldVi(hay).includes(q)
    })
  }, [critical, q])

  const pairs = useMemo(() => {
    if (!q) return TOP_N4_TRANSITIVITY_PAIRS
    return TOP_N4_TRANSITIVITY_PAIRS.filter((p) => {
      const hay = `${p.viKanji} ${p.viKana} ${p.vtKanji} ${p.vtKana} ${p.meaning}`
      return foldVi(hay).includes(q)
    })
  }, [q])

  const transitivityNotes = useMemo(() => {
    const map = new Map<string, string>()
    if (!transitivity) return map
    for (const pair of transitivity.verbPairs) {
      if (pair.note) {
        map.set(pair.transitive.kanji, t(pair.note))
      }
    }
    return map
  }, [transitivity, t])

  const morningChecklist = critical?.examMorningChecklist ?? []

  return (
    <div className="min-w-0 space-y-6">
      {/* 1. 6-Block 1-Day Cram Plan */}
      <section className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold">
            {L('1-Day 6-Block Cram Plan', 'Kế hoạch ôn cấp tốc 6 khung giờ trong 1 ngày')}
          </h2>
          <span className="font-mono text-xs text-muted-foreground">
            {L('Today → Exam Morning', 'Hôm nay → Sáng ngày thi')}
          </span>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {CRAM_PLAN_BLOCKS.map((block) => (
            <article key={block.id} className="flex min-w-0 flex-col justify-between gap-2.5 border bg-card p-3.5">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-muted-foreground">
                  <span>{block.slot}</span>
                  <Badge variant="outline" className="font-mono text-[11px]">
                    {block.duration}
                  </Badge>
                </div>
                <h3 className="text-sm font-semibold">{block.title}</h3>
                <p className="text-xs leading-relaxed text-muted-foreground">{block.focus}</p>
              </div>
              {block.actionTab && block.actionLabel && (
                <div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs"
                    onClick={() => onJumpTab(block.actionTab!)}
                  >
                    {block.actionLabel} →
                  </Button>
                </div>
              )}
              {block.href && block.actionLabel && (
                <div>
                  <EntityPreview
                    target={{
                      kind: 'section',
                      title: L('JLPT Exams', 'Đề thi JLPT'),
                      badge: L('Practice', 'Luyện đề'),
                      summary: L(
                        'Official past papers, VDJ mocks, Study Plan, Audit, and Mistake Notebook.',
                        'Đề thi thật các năm, đề thử VDJ, Lộ trình học, Rà soát và Sổ lỗi sai.',
                      ),
                      highlights: [
                        L(
                          'Timed Vocabulary, Grammar, Reading & Listening sections',
                          'Luyện bấm giờ Từ vựng, Ngữ pháp, Đọc hiểu & Nghe hiểu',
                        ),
                        L(
                          'Spaced retries for missed items in the Mistake Notebook',
                          'Ôn lại câu sai cách quãng trong Sổ lỗi sai',
                        ),
                        L(
                          '07/2026 Audit & Critical Revision shortcuts',
                          'Lối tắt Rà soát 07/2026 & Ôn tập trọng tâm',
                        ),
                      ],
                    }}
                  >
                    <Link
                      to={block.href}
                      className={buttonVariants({
                        variant: 'outline',
                        size: 'sm',
                        className: 'h-7 text-xs',
                      })}
                    >
                      {block.actionLabel} →
                    </Link>
                  </EntityPreview>
                </div>
              )}
            </article>
          ))}
        </div>
      </section>

      {/* 2. Keigo & Giving/Receiving Rapid Reference */}
      <section className="min-w-0 space-y-3">
        <h2 className="text-lg font-semibold">
          {L('Keigo & Giving / Receiving Rapid Table', 'Bảng tra nhanh Kính ngữ & Cho – Nhận')}
        </h2>

        {/* Giving & Receiving */}
        <div className="overflow-x-auto border bg-card">
          <table className="w-full min-w-[520px] border-collapse text-sm">
            <thead>
              <tr className="border-b bg-muted/40 text-left font-mono text-xs text-muted-foreground">
                <th className="px-3 py-2">{L('Plain', 'Thông thường')}</th>
                <th className="px-3 py-2">{L('Polite / Keigo', 'Kính ngữ')}</th>
                <th className="px-3 py-2">{L('Direction & 〜て Form', 'Hướng & dạng 〜て')}</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {GIVING_RECEIVING_ROWS.map((row) => {
                const key = `surv:give:${row.plain}`
                const masked = selfTest && !peeked.has(key)
                return (
                  <tr key={row.plain} className="align-top">
                    <td className="px-3 py-2.5 font-semibold whitespace-nowrap">
                      <RubyPair kanji={row.plain} kana={row.plainKana} />
                    </td>
                    <td className="px-3 py-2.5 text-xs">
                      <PeekMask selfTest={selfTest} masked={masked} onToggle={() => onTogglePeek(key)}>
                        <div>
                          <div className="font-medium">
                            <RubyPair kanji={row.keigoJa} kana={row.keigoKana} />
                          </div>
                          <div className="text-muted-foreground">{row.keigoNote}</div>
                        </div>
                      </PeekMask>
                    </td>
                    <td className="px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
                      <PeekMask selfTest={selfTest} masked={masked} onToggle={() => onTogglePeek(key)}>
                        <div className="space-y-0.5">
                          <div className="text-foreground">{row.direction}</div>
                          <div>{row.teForm}</div>
                        </div>
                      </PeekMask>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {/* Formula strip */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="border bg-card p-3 text-xs leading-relaxed">
            <div className="font-mono font-semibold uppercase">
              {L('Honorific (尊敬語 · Elevate Other)', 'Tôn kính ngữ (尊敬語 · Nâng đối phương)')}
            </div>
            <div className="mt-1 text-sm font-medium">
              {L(
                <span lang="ja">お + V(ます-stem) + になる ／ ご + N(する) + になる ／ V-られる</span>,
                <span lang="ja">お + V(bỏ ます) + になる ／ ご + N(する) + になる ／ V-られる</span>,
              )}
            </div>
            <p className="mt-0.5 text-muted-foreground">
              {L(
                'Used for superiors/customers’ actions — NEVER for your own actions.',
                'Dùng cho hành động của cấp trên/khách — KHÔNG BAO GIỜ dùng cho bản thân.',
              )}
            </p>
          </div>
          <div className="border bg-card p-3 text-xs leading-relaxed">
            <div className="font-mono font-semibold uppercase">
              {L('Humble (謙譲語 · Lower Self)', 'Khiêm nhường ngữ (謙譲語 · Hạ bản thân)')}
            </div>
            <div className="mt-1 text-sm font-medium">
              {L(
                <span lang="ja">お + V(ます-stem) + する ／ ご + N(する) + する</span>,
                <span lang="ja">お + V(bỏ ます) + する ／ ご + N(する) + する</span>,
              )}
            </div>
            <p className="mt-0.5 text-muted-foreground">
              {L(
                'Used for YOUR own action done toward a superior (e.g. お持ちします).',
                'Dùng cho hành động CỦA MÌNH hướng tới cấp trên (vd: お持ちします).',
              )}
            </p>
          </div>
        </div>

        {/* Irregular Keigo table */}
        <div className="overflow-x-auto border bg-card">
          <table className="w-full min-w-[500px] border-collapse text-sm">
            <thead>
              <tr className="border-b bg-muted/40 text-left font-mono text-xs text-muted-foreground">
                <th className="px-3 py-2">{L('Plain Verb', 'Động từ thường')}</th>
                <th className="px-3 py-2">{L('Honorific (尊敬語)', 'Tôn kính ngữ')}</th>
                <th className="px-3 py-2">{L('Humble (謙譲語)', 'Khiêm nhường ngữ')}</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {KEIGO_IRREGULAR_ROWS.map((row) => {
                const key = `surv:keigo:${row.plain}`
                const masked = selfTest && !peeked.has(key)
                return (
                  <tr key={row.plain} className="align-top">
                    <td className="px-3 py-2">
                      <div className="font-medium">
                        <RubyPair kanji={row.plain} kana={row.plainKana} />
                      </div>
                      <div className="text-xs text-muted-foreground">{row.meaning}</div>
                    </td>
                    <td className="px-3 py-2 font-medium">
                      <PeekMask selfTest={selfTest} masked={masked} onToggle={() => onTogglePeek(key)}>
                        <RubyPair kanji={row.sonkeigo} kana={row.sonkeigoKana} />
                      </PeekMask>
                    </td>
                    <td className="px-3 py-2 font-medium">
                      <PeekMask selfTest={selfTest} masked={masked} onToggle={() => onTogglePeek(key)}>
                        <RubyPair kanji={row.kenjougo} kana={row.kenjougoKana} />
                      </PeekMask>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* 3. Top N4 Grammar Showdowns */}
      {showdowns.length > 0 && (
        <section className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-semibold">
              {L('Top N4 Grammar Showdowns', 'Cặp ngữ pháp N4 cực dễ nhầm')}
            </h2>
            <EntityPreview
              target={{
                kind: 'section',
                title: L('Critical Revision', 'Ôn tập trọng tâm'),
                badge: L('JLPT N4', 'JLPT N4'),
                summary: L(
                  'High-frequency exam targets distilled from past JLPT N4 papers and sprint priorities.',
                  'Các mục tiêu ra thi tần suất cao đúc kết từ đề JLPT N4 các năm và ưu tiên nước rút.',
                ),
                highlights: [
                  L(
                    'Tier S/A grammar traps, showdowns, ★ order & cloze',
                    'Ngữ pháp bẫy hạng S/A, cặp dễ nhầm, ★ & điền đoạn',
                  ),
                  L(
                    'Tested M1/M2 kanji, N4 anchors & look-alikes',
                    'Kanji đã ra M1/M2, chữ trụ cột N4 & chữ gần giống',
                  ),
                  L(
                    'Tricky vocab pairs, M4 paraphrases & M5 usage traps',
                    'Cặp từ dễ nhầm, đồng nghĩa M4 & bẫy cách dùng M5',
                  ),
                  L(
                    'Sprint drills & listening pitfalls checklist',
                    'Luyện nước rút & danh sách lưu ý bẫy nghe hiểu',
                  ),
                ],
              }}
            >
              <Link
                to="/exams/critical"
                search={{ tab: 'grammar', sub: 'showdowns' }}
                className="text-xs text-primary hover:underline"
              >
                {L('Open Critical Revision →', 'Mở Ôn trọng tâm →')}
              </Link>
            </EntityPreview>
          </div>
          <div className="space-y-3">
            {showdowns.map((s) => (
              <article key={s.id} className="min-w-0 space-y-2.5 border bg-card p-3.5">
                <h3 className="text-sm font-semibold">{t(s.title)}</h3>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {s.entries.map((entry, idx) => {
                    const key = `surv:sd:${s.id}:${idx}`
                    const masked = selfTest && !peeked.has(key)
                    return (
                      <div key={idx} className="space-y-1 border bg-muted/20 p-2.5 text-xs">
                        <div lang="ja" className="text-sm font-semibold">
                          {entry.form}
                        </div>
                        <PeekMask selfTest={selfTest} masked={masked} onToggle={() => onTogglePeek(key)}>
                          <p className="leading-relaxed text-muted-foreground">{t(entry.rule)}</p>
                        </PeekMask>
                        <div className="border-t pt-1.5">
                          <p lang="ja" className="text-sm leading-relaxed break-words">
                            {entry.exampleJa}
                            <ParseSentenceLink ja={entry.exampleJa} />
                          </p>
                          {!masked && (
                            <p className="mt-0.5 text-muted-foreground">{t(entry.exampleMeaning)}</p>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
                <div className="border-l-2 border-foreground bg-muted/40 px-2.5 py-1.5 text-xs leading-relaxed">
                  <span className="font-semibold">{L('Exam rule: ', 'Mẹo chọn nhanh: ')}</span>
                  {t(s.examRule)}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* 4. Top 20 N4 Transitivity Pairs */}
      <section className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold">
            {L('20 Must-Know N4 Transitivity Pairs', '20 cặp Tự – Tha động từ N4 bắt buộc nhớ')}
          </h2>
          <EntityPreview
            target={{
              kind: 'section',
              title: L('Transitivity Pairs', 'Cặp Tự – Tha động từ'),
              badge: L('Reference', 'Tra cứu'),
              summary: L(
                'Complete N5–N4 intransitive (が) vs. transitive (を) verb pairs with pattern rules and notes.',
                'Toàn bộ cặp tự động từ (が) – tha động từ (を) N5–N4 kèm quy tắc nhận diện và ghi chú.',
              ),
              highlights: [
                L(
                  'Intransitive (〜ある / 〜える) vs. transitive (〜える / 〜す) patterns',
                  'Quy luật tự động từ (〜ある / 〜える) và tha động từ (〜える / 〜す)',
                ),
                L(
                  'Side-by-side が / を particle contrasts',
                  'Đối chiếu trực tiếp cách dùng trợ từ が và を',
                ),
                L(
                  'Searchable full pair table with furigana',
                  'Bảng đầy đủ có furigana, hỗ trợ tìm kiếm nhanh',
                ),
              ],
            }}
          >
            <Link to="/reference/transitivity" className="text-xs text-primary hover:underline">
              {L('Full Transitivity Reference →', 'Xem toàn bộ Tự – Tha động từ →')}
            </Link>
          </EntityPreview>
        </div>

        <div className="overflow-x-auto border bg-card">
          <table className="w-full min-w-[460px] border-collapse text-sm">
            <thead>
              <tr className="border-b bg-muted/40 text-left font-mono text-xs text-muted-foreground">
                <th className="px-3 py-2">
                  {L('Intransitive', 'Tự động từ')} · <span lang="ja">が</span>
                </th>
                <th className="px-3 py-2">
                  {L('Transitive', 'Tha động từ')} · <span lang="ja">を</span>
                </th>
                <th className="px-3 py-2">{L('Meaning', 'Nghĩa')}</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {pairs.map((p) => {
                const key = `surv:tr:${p.id}`
                const masked = selfTest && !peeked.has(key)
                const extraNote = transitivityNotes.get(p.vtKanji)
                return (
                  <tr key={p.id} className="align-top">
                    <td className="px-3 py-2 font-medium whitespace-nowrap">
                      <RubyPair kanji={p.viKanji} kana={p.viKana} />
                    </td>
                    <td className="px-3 py-2 font-medium whitespace-nowrap">
                      <RubyPair kanji={p.vtKanji} kana={p.vtKana} />
                    </td>
                    <td className="px-3 py-2 text-xs text-muted-foreground">
                      <PeekMask selfTest={selfTest} masked={masked} onToggle={() => onTogglePeek(key)}>
                        <div className="space-y-0.5">
                          <div className="text-foreground">{p.meaning}</div>
                          {extraNote && <div>{extraNote}</div>}
                        </div>
                      </PeekMask>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* 5. Exam-Morning Checklist */}
      {morningChecklist.length > 0 && (
        <section className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-semibold">
              {L('Exam-Morning Checklist', 'Danh sách kiểm tra sáng ngày thi')}
            </h2>
            <span className="font-mono text-xs text-muted-foreground">
              {morningChecklist.filter((i) => completedTasks[i.id]).length}/{morningChecklist.length}
            </span>
          </div>
          <div className="divide-y border bg-card">
            {morningChecklist.map((item) => {
              const done = Boolean(completedTasks[item.id])
              return (
                <div key={item.id} className={cn('p-3.5', done && 'opacity-65')}>
                  <label className="flex items-start gap-2.5">
                    <Checkbox
                      checked={done}
                      onCheckedChange={() => toggleTask(item.id)}
                      className="mt-0.5"
                    />
                    <span className="min-w-0 flex-1 space-y-1">
                      <span className={cn('block text-sm font-medium', done && 'line-through')}>
                        {t(item.title)}
                      </span>
                      <span className="block text-xs leading-relaxed text-muted-foreground">
                        {t(item.detail)}
                      </span>
                    </span>
                  </label>
                </div>
              )
            })}
          </div>
        </section>
      )}
    </div>
  )
}

function ShowMoreBar({
  shown,
  total,
  step,
  onMore,
}: {
  shown: number
  total: number
  step: number
  onMore: () => void
}) {
  const remaining = total - shown
  const nextBatch = Math.min(step, remaining)
  return (
    <div className="flex justify-center pt-1">
      <Button variant="outline" onClick={onMore} className="w-full sm:w-auto">
        {L(
          `Show ${nextBatch} More (${remaining} remaining)`,
          `Xem thêm ${nextBatch} mục (còn ${remaining})`,
        )}
      </Button>
    </div>
  )
}

function LoadingPanel() {
  return (
    <div className="border bg-card py-10 text-center font-mono text-xs text-muted-foreground">
      {L('Loading N4 dataset…', 'Đang tải dữ liệu N4…')}
    </div>
  )
}

function EmptyPanel() {
  return (
    <div className="border bg-card py-10 text-center text-sm text-muted-foreground">
      {L('No matching items. Try clearing search or filters.', 'Không có mục phù hợp. Hãy thử xóa từ khóa hoặc bộ lọc.')}
    </div>
  )
}
