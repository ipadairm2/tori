/**
 * Verb classes, matching JMdict part-of-speech tags verbatim so the data
 * pipeline needs no mapping table.
 */
import { L } from '../lang'

export type GodanClass =
  | 'v5u' // 買う
  | 'v5u-s' // 問う・請う (te/ta: 問うて・問うた)
  | 'v5k' // 書く
  | 'v5k-s' // 行く (te/ta: 行って・行った)
  | 'v5g' // 泳ぐ
  | 'v5s' // 話す
  | 'v5t' // 待つ
  | 'v5n' // 死ぬ
  | 'v5b' // 遊ぶ
  | 'v5m' // 読む
  | 'v5r' // 帰る
  | 'v5r-i' // ある (negative: ない)
  | 'v5aru' // くださる・なさる etc. (stem: ください)

export type VerbClass =
  | GodanClass
  | 'v1' // 食べる
  | 'v1-s' // くれる (imperative: くれ)
  | 'vs' // する / N+する
  | 'vk' // 来る

export type ClassGroup = 'godan' | 'ichidan' | 'suru' | 'kuru'

export function classGroup(cls: VerbClass): ClassGroup {
  if (cls === 'vs') return 'suru'
  if (cls === 'vk') return 'kuru'
  if (cls === 'v1' || cls === 'v1-s') return 'ichidan'
  return 'godan'
}

export type ConjugationForm =
  | 'non-past'
  | 'non-past-polite'
  | 'negative'
  | 'negative-polite'
  | 'past'
  | 'past-polite'
  | 'past-negative'
  | 'past-negative-polite'
  | 'te'
  | 'te-negative'
  | 'te-negative-naide'
  | 'stem'
  | 'potential'
  | 'passive'
  | 'causative'
  | 'causative-passive'
  | 'volitional'
  | 'volitional-polite'
  | 'imperative'
  | 'prohibitive'
  | 'conditional-ba'
  | 'conditional-tara'
  | 'tai'

/** Minimum shape the engine needs; VerbEntry from the dataset satisfies it. */
export interface ConjugatableVerb {
  kanji: string
  kana: string
  class: VerbClass
}

export interface ConjugatedForm {
  kanji: string
  kana: string
}

export const CONJUGATION_FORMS: readonly ConjugationForm[] = [
  'non-past',
  'non-past-polite',
  'negative',
  'negative-polite',
  'past',
  'past-polite',
  'past-negative',
  'past-negative-polite',
  'te',
  'te-negative',
  'te-negative-naide',
  'stem',
  'potential',
  'passive',
  'causative',
  'causative-passive',
  'volitional',
  'volitional-polite',
  'imperative',
  'prohibitive',
  'conditional-ba',
  'conditional-tara',
  'tai',
] as const

export interface FormLabel {
  /** English label, e.g. "Negative" */
  label: string
  /** Japanese grammar name, e.g. ない形 */
  ja: string
  /** Short hint of the meaning, e.g. "don't / won't" */
  hint: string
  /** A sentence on when/why the form is used. */
  usage: string
}

export const FORM_LABELS: Record<ConjugationForm, FormLabel> = {
  'non-past': {
    label: L('Non-past', 'Hiện tại'),
    ja: '辞書形',
    hint: L('do / will do', 'làm / sẽ làm'),
    usage: L(
      'The plain present/future tense — "I eat", "I will eat". Also the form found in dictionaries and used before nouns (食べる人).',
      'Thì hiện tại/tương lai thông thường ("tôi ăn", "tôi sẽ ăn"). Đây cũng là dạng tra từ điển và đứng trước danh từ (食べる人).',
    ),
  },
  'non-past-polite': {
    label: L('Non-past polite', 'Hiện tại lịch sự'),
    ja: 'ます形',
    hint: L('do (polite)', 'làm (lịch sự)'),
    usage: L(
      'The standard polite present/future, used with strangers, colleagues, and in most everyday adult conversation.',
      'Dạng hiện tại/tương lai lịch sự chuẩn, dùng với người lạ, đồng nghiệp và trong giao tiếp hàng ngày.',
    ),
  },
  negative: {
    label: L('Negative', 'Phủ định'),
    ja: 'ない形',
    hint: L("don't / won't", 'không làm'),
    usage: L(
      'Plain "don\'t / won\'t" for casual speech. Also the base for many patterns such as 〜ないで and 〜なければならない.',
      'Dạng "không làm" thông thường trong văn nói. Cũng là gốc của nhiều mẫu câu như 〜ないで và 〜なければならない.',
    ),
  },
  'negative-polite': {
    label: L('Negative polite', 'Phủ định lịch sự'),
    ja: 'ません',
    hint: L("don't (polite)", 'không làm (lịch sự)'),
    usage: L(
      'Polite "don\'t / won\'t" — the ます-form counterpart of ない.',
      'Dạng "không làm" lịch sự, tương ứng thể ます của ない.',
    ),
  },
  past: {
    label: L('Past', 'Quá khứ'),
    ja: 'た形',
    hint: L('did', 'đã làm'),
    usage: L(
      'Plain past — "ate", "went". Casual speech, and the base for たら conditionals and 〜たことがある (have done before).',
      'Quá khứ thông thường ("đã ăn", "đã đi"). Dùng trong văn nói thân mật và làm gốc cho điều kiện たら hoặc 〜たことがある (từng làm).',
    ),
  },
  'past-polite': {
    label: L('Past polite', 'Quá khứ lịch sự'),
    ja: 'ました',
    hint: L('did (polite)', 'đã làm (lịch sự)'),
    usage: L('Polite past for everyday adult conversation.', 'Quá khứ lịch sự dùng trong giao tiếp hàng ngày.'),
  },
  'past-negative': {
    label: L('Past negative', 'Quá khứ phủ định'),
    ja: 'なかった',
    hint: L("didn't", 'đã không làm'),
    usage: L(
      'Plain "didn\'t". Conjugates like an い-adjective in the past (〜なかった).',
      'Dạng "đã không làm" thông thường. Chia tiếp như tính từ đuôi い ở quá khứ (〜なかった).',
    ),
  },
  'past-negative-polite': {
    label: L('Past negative polite', 'Quá khứ phủ định lịch sự'),
    ja: 'ませんでした',
    hint: L("didn't (polite)", 'đã không làm (lịch sự)'),
    usage: L('Polite "didn\'t" — ません plus でした.', 'Dạng "đã không làm" lịch sự (ません ghép với でした).'),
  },
  te: {
    label: L('Te form', 'Thể て'),
    ja: 'て形',
    hint: L('doing / and…', 'đang làm / rồi…'),
    usage: L(
      'The connector form: linking actions (食べて行く), requests (〜てください), ongoing states (〜ている), and permission (〜てもいい). Probably the most useful form to master.',
      'Dạng nối đa năng: nối hành động (食べて行く), nhờ vả (〜てください), trạng thái tiếp diễn (〜ている), xin phép (〜てもいい). Đây là dạng quan trọng nhất cần nắm vững.',
    ),
  },
  // The two negative te connectors are separate forms so the whole app —
  // detail tables, cheatsheets, quiz — teaches the なくて/ないで split the
  // same way. The id 'te-negative' keeps meaning なくて: stored progress
  // and shared quiz URLs predate the split and must stay valid.
  'te-negative': {
    label: L('Negative te なくて', 'Thể て phủ định なくて'),
    ja: 'なくて',
    hint: L('not doing, so…', 'không làm nên…'),
    usage: L(
      '"Not doing so, (so)…" — links a negative clause as a cause or contrast: 朝ご飯を食べなくて、お腹が空いた ("didn\'t eat, so I\'m hungry"). For "without doing so", use the ないで form.',
      '"Vì không làm nên…": nối mệnh đề phủ định chỉ nguyên nhân hoặc tương phản, như 朝ご飯を食べなくて、お腹が空いた ("không ăn sáng nên đói"). Để nói "mà không làm", hãy dùng ないで.',
    ),
  },
  'te-negative-naide': {
    label: L('Negative te ないで', 'Thể て phủ định ないで'),
    ja: 'ないで',
    hint: L('without doing so', 'mà không làm'),
    usage: L(
      '"Without doing so" — the skipped action accompanies the main verb: 朝ご飯を食べないで出かけた ("went out without eating"). Also the base of negative requests (〜ないでください). For a cause or contrast, use なくて.',
      '"Mà không làm": hành động bị bỏ qua đi kèm động từ chính, như 朝ご飯を食べないで出かけた ("ra ngoài mà không ăn sáng"). Cũng là gốc câu đề nghị đừng làm (〜ないでください). Để chỉ nguyên nhân hay tương phản, hãy dùng なくて.',
    ),
  },
  stem: {
    label: L('Stem', 'Gốc động từ'),
    ja: '連用形',
    hint: L('masu stem', 'gốc ます'),
    usage: L(
      'The base that ます attaches to. Also combines with other verbs (食べに行く, 書き始める) and stands alone in formal writing.',
      'Phần gốc để ghép với ます. Cũng ghép với động từ khác (食べに行く, 書き始める) hoặc đứng độc lập trong văn viết trang trọng.',
    ),
  },
  potential: {
    label: L('Potential', 'Thể khả năng'),
    ja: '可能形',
    hint: L('can do', 'có thể làm'),
    usage: L(
      'Expresses ability or possibility — "can eat", "can go". The object usually takes が rather than を (寿司が食べられる).',
      'Diễn tả năng lực hoặc khả năng ("có thể ăn", "có thể đi"). Tân ngữ thường đi với が thay vì を (寿司が食べられる).',
    ),
  },
  passive: {
    label: L('Passive', 'Thể bị động'),
    ja: '受身形',
    hint: L('is done (to me)', 'bị / được làm'),
    usage: L(
      '"Was done (to someone)" — often with a nuance of being affected (雨に降られた). The same shape is also used as respectful language.',
      'Diễn tả việc "bị/được làm", thường mang sắc thái bị tác động (雨に降られた). Dạng này cũng dùng làm tôn kính ngữ.',
    ),
  },
  causative: {
    label: L('Causative', 'Thể sai khiến'),
    ja: '使役形',
    hint: L('make / let do', 'bắt / cho phép làm'),
    usage: L(
      '"Make or let someone do" — 食べさせる can mean forcing or permitting; context and particles (に/を) decide.',
      '"Bắt hoặc cho phép ai làm": 食べさせる có thể mang nghĩa ép buộc hoặc cho phép tùy ngữ cảnh và trợ từ (に/を).',
    ),
  },
  'causative-passive': {
    label: L('Causative-passive', 'Sai khiến bị động'),
    ja: '使役受身形',
    hint: L('is made to do', 'bị bắt làm'),
    usage: L(
      '"Was made to do" — being forced against one\'s will: 野菜を食べさせられた "I was made to eat vegetables".',
      '"Bị bắt phải làm", diễn tả sự ép buộc trái ý muốn: 野菜を食べさせられた ("tôi bị bắt ăn rau").',
    ),
  },
  volitional: {
    label: L('Volitional', 'Thể ý hướng'),
    ja: '意向形',
    hint: L("let's / shall", 'hãy / định làm'),
    usage: L(
      '"Let\'s…" in casual speech (行こう), or intention when paired with と思う (行こうと思う "I think I\'ll go").',
      'Rủ rê "cùng làm…" trong văn nói (行こう), hoặc nêu dự định khi đi với と思う (行こうと思う "tôi định đi").',
    ),
  },
  'volitional-polite': {
    label: L('Volitional polite', 'Ý hướng lịch sự'),
    ja: 'ましょう',
    hint: L("let's (polite)", 'cùng làm (lịch sự)'),
    usage: L(
      'The polite "let\'s…" — 行きましょう. Also offers help: 手伝いましょうか.',
      'Dạng rủ rê lịch sự "cùng làm…" (行きましょう), hoặc đề nghị giúp đỡ: 手伝いましょうか.',
    ),
  },
  imperative: {
    label: L('Imperative', 'Thể mệnh lệnh'),
    ja: '命令形',
    hint: L('do it!', 'làm đi!'),
    usage: L(
      'For blunt, direct commands — sports coaching (頑張れ), drill sergeants, warning signs, or shouted in anger. Too abrupt for daily use; for polite requests, use 〜てください (built from the te-form) instead.',
      'Dùng cho mệnh lệnh trực diện: cổ vũ thể thao (頑張れ), biển cảnh báo hoặc quát tháo. Quá sỗ sàng cho giao tiếp thường ngày; để nhờ vả lịch sự, hãy dùng 〜てください (từ thể て).',
    ),
  },
  prohibitive: {
    label: L('Prohibitive', 'Thể cấm chỉ'),
    ja: '禁止形',
    hint: L("don't do it!", 'cấm làm!'),
    usage: L(
      'A blunt "don\'t do that!" — 行くな. Strong language, mostly heard in fiction, from angry speakers, or on warning signs.',
      'Lệnh cấm gay gắt "đừng có làm!" (行くな). Sắc thái rất mạnh, thường gặp trên biển cảnh báo hoặc trong phim truyện.',
    ),
  },
  'conditional-ba': {
    label: L('Conditional ば', 'Điều kiện ば'),
    ja: 'ば形',
    hint: L('if one does', 'nếu làm'),
    usage: L(
      '"If X, then Y" — a neutral, logical condition: 食べれば "if (you) eat". Common in proverbs and general truths.',
      '"Nếu X thì Y", điều kiện mang tính logic hoặc giả định: 食べれば ("nếu ăn"). Thường gặp trong tục ngữ và quy luật chung.',
    ),
  },
  'conditional-tara': {
    label: L('Conditional たら', 'Điều kiện たら'),
    ja: 'たら形',
    hint: L('if/when one does', 'nếu / khi làm'),
    usage: L(
      'The most conversational "if/when": 食べたら "if/when (you) eat". Also sequences events — "after doing X".',
      'Cách nói "nếu / khi" thông dụng nhất trong hội thoại: 食べたら ("nếu/khi ăn"). Cũng dùng để nối thứ tự "sau khi làm X".',
    ),
  },
  tai: {
    label: L('Desire', 'Thể mong muốn'),
    ja: 'たい形',
    hint: L('want to do', 'muốn làm'),
    usage: L(
      '"Want to do" — 食べたい. Conjugates like an い-adjective; for someone else\'s desires use 〜たがる.',
      '"Muốn làm" (食べたい). Chia tiếp như tính từ đuôi い; khi nói về mong muốn của người khác thì dùng 〜たがる.',
    ),
  },
}

/** Forms built on ます (formal register). */
export const POLITE_FORMS: ReadonlySet<ConjugationForm> = new Set([
  'non-past-polite',
  'negative-polite',
  'past-polite',
  'past-negative-polite',
  'volitional-polite',
])

/** Forms expressing negation (ない/ません family). */
export const NEGATIVE_FORMS: ReadonlySet<ConjugationForm> = new Set([
  'negative',
  'negative-polite',
  'past-negative',
  'past-negative-polite',
  'te-negative',
  'te-negative-naide',
])

/** Display grouping used by the detail page's conjugation table and quiz setup. */
export const FORM_GROUPS: readonly { label: string; forms: readonly ConjugationForm[] }[] = [
  { label: L('Basic', 'Cơ bản'), forms: ['non-past', 'non-past-polite', 'negative', 'negative-polite'] },
  { label: L('Past', 'Quá khứ'), forms: ['past', 'past-polite', 'past-negative', 'past-negative-polite'] },
  { label: L('Te form & stem', 'Thể て & gốc từ'), forms: ['te', 'te-negative', 'te-negative-naide', 'stem'] },
  {
    label: L('Potential, passive & causative', 'Khả năng, bị động & sai khiến'),
    forms: ['potential', 'passive', 'causative', 'causative-passive'],
  },
  {
    label: L('Volitional & commands', 'Ý hướng & mệnh lệnh'),
    forms: ['volitional', 'volitional-polite', 'imperative', 'prohibitive'],
  },
  { label: L('Conditional & desire', 'Điều kiện & mong muốn'), forms: ['conditional-ba', 'conditional-tara', 'tai'] },
] as const

export const CLASS_LABELS: Record<VerbClass, string> = {
  v5u: 'Godan -u',
  'v5u-s': 'Godan -u (問う)',
  v5k: 'Godan -ku',
  'v5k-s': 'Godan -ku (行く)',
  v5g: 'Godan -gu',
  v5s: 'Godan -su',
  v5t: 'Godan -tsu',
  v5n: 'Godan -nu',
  v5b: 'Godan -bu',
  v5m: 'Godan -mu',
  v5r: 'Godan -ru',
  'v5r-i': 'Godan -ru (ある)',
  v5aru: L('Godan honorific', 'Godan kính ngữ'),
  v1: 'Ichidan',
  'v1-s': 'Ichidan (くれる)',
  vs: L('する verb', 'Động từ する'),
  vk: L('来る verb', 'Động từ 来る'),
}
