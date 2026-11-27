import { L } from '../lang'
import { GODAN_ENDINGS, godanSuffix } from './godan'
import {
  classGroup,
  FORM_LABELS,
  type ClassGroup,
  type ConjugationForm,
  type GodanClass,
  type VerbClass,
} from './types'

export interface RuleCard {
  form: ConjugationForm
  group: ClassGroup
  /** e.g. "Negative — Godan verbs" */
  title: string
  /** e.g. "〜く → 〜かない" */
  pattern: string
  explanation: string
  exceptions?: string
}

const GROUP_TITLES: Record<ClassGroup, string> = {
  godan: L('Godan (u-verbs)', 'Godan (động từ -u)'),
  ichidan: L('Ichidan (ru-verbs)', 'Ichidan (động từ -ru)'),
  suru: L('する verbs', 'Động từ する'),
  kuru: '来る',
}

/** How to build the form, phrased for the whole class group. */
const EXPLANATIONS: Record<ConjugationForm, Record<ClassGroup, string>> = {
  'non-past': {
    godan: L(
      'The dictionary form itself — used for present and future in plain speech.',
      'Chính là dạng từ điển, dùng cho hiện tại và tương lai ở thể thông thường.',
    ),
    ichidan: L(
      'The dictionary form itself — used for present and future in plain speech.',
      'Chính là dạng từ điển, dùng cho hiện tại và tương lai ở thể thông thường.',
    ),
    suru: L(
      'The dictionary form itself — used for present and future in plain speech.',
      'Chính là dạng từ điển, dùng cho hiện tại và tương lai ở thể thông thường.',
    ),
    kuru: L(
      'The dictionary form itself — used for present and future in plain speech.',
      'Chính là dạng từ điển, dùng cho hiện tại và tương lai ở thể thông thường.',
    ),
  },
  'non-past-polite': {
    godan: L(
      'Change the final -u sound to its -i row sound, then add ます.',
      'Đổi âm cuối hàng -u sang hàng -i, rồi thêm ます.',
    ),
    ichidan: L('Drop る and add ます.', 'Bỏ る rồi thêm ます.'),
    suru: L('する becomes します (stem し + ます).', 'する thành します (gốc し + ます).'),
    kuru: L(
      '来る becomes 来ます, read きます (stem き + ます).',
      '来る thành 来ます, đọc きます (gốc き + ます).',
    ),
  },
  negative: {
    godan: L(
      'Change the final -u sound to its -a row sound, then add ない. Verbs ending in う take わ, not あ.',
      'Đổi âm cuối hàng -u sang hàng -a, rồi thêm ない. Động từ kết thúc bằng う đổi thành わ, không phải あ.',
    ),
    ichidan: L('Drop る and add ない.', 'Bỏ る rồi thêm ない.'),
    suru: L('する becomes しない.', 'する thành しない.'),
    kuru: L(
      '来る becomes 来ない, read こない — the stem reading shifts to こ.',
      '来る thành 来ない, đọc こない (âm gốc đổi sang こ).',
    ),
  },
  'negative-polite': {
    godan: L('Make the masu stem (-i row sound) and add ません.', 'Lấy gốc ます (hàng -i) rồi thêm ません.'),
    ichidan: L('Drop る and add ません.', 'Bỏ る rồi thêm ません.'),
    suru: L('する becomes しません.', 'する thành しません.'),
    kuru: L('来る becomes 来ません, read きません.', '来る thành 来ません, đọc きません.'),
  },
  past: {
    godan: L(
      'Use the euphonic (onbin) ending: う・つ・る → った / ぬ・ぶ・む → んだ / く → いた / ぐ → いだ / す → した.',
      'Biến âm (onbin) theo đuôi: う・つ・る → った / ぬ・ぶ・む → んだ / く → いた / ぐ → いだ / す → した.',
    ),
    ichidan: L('Drop る and add た.', 'Bỏ る rồi thêm た.'),
    suru: L('する becomes した.', 'する thành した.'),
    kuru: L('来る becomes 来た, read きた.', '来る thành 来た, đọc きた.'),
  },
  'past-polite': {
    godan: L('Make the masu stem and add ました.', 'Lấy gốc ます rồi thêm ました.'),
    ichidan: L('Drop る and add ました.', 'Bỏ る rồi thêm ました.'),
    suru: L('する becomes しました.', 'する thành しました.'),
    kuru: L('来る becomes 来ました, read きました.', '来る thành 来ました, đọc きました.'),
  },
  'past-negative': {
    godan: L(
      'Make the negative (-a row + ない), then replace ない with なかった.',
      'Chia thể phủ định (hàng -a + ない), rồi đổi ない thành なかった.',
    ),
    ichidan: L('Drop る and add なかった.', 'Bỏ る rồi thêm なかった.'),
    suru: L('する becomes しなかった.', 'する thành しなかった.'),
    kuru: L('来る becomes 来なかった, read こなかった.', '来る thành 来なかった, đọc こなかった.'),
  },
  'past-negative-polite': {
    godan: L('Make the masu stem and add ませんでした.', 'Lấy gốc ます rồi thêm ませんでした.'),
    ichidan: L('Drop る and add ませんでした.', 'Bỏ る rồi thêm ませんでした.'),
    suru: L('する becomes しませんでした.', 'する thành しませんでした.'),
    kuru: L('来る becomes 来ませんでした, read きませんでした.', '来る thành 来ませんでした, đọc きませんでした.'),
  },
  te: {
    godan: L(
      'Same sound changes as the past tense, ending in て/で instead of た/だ: う・つ・る → って / ぬ・ぶ・む → んで / く → いて / ぐ → いで / す → して.',
      'Biến âm giống quá khứ, đổi た/だ thành て/で: う・つ・る → って / ぬ・ぶ・む → んで / く → いて / ぐ → いで / す → して.',
    ),
    ichidan: L('Drop る and add て.', 'Bỏ る rồi thêm て.'),
    suru: L('する becomes して.', 'する thành して.'),
    kuru: L('来る becomes 来て, read きて.', '来る thành 来て, đọc きて.'),
  },
  'te-negative': {
    godan: L('Make the negative, then replace ない with なくて.', 'Chia thể phủ định rồi đổi ない thành なくて.'),
    ichidan: L('Drop る and add なくて.', 'Bỏ る rồi thêm なくて.'),
    suru: L('する becomes しなくて.', 'する thành しなくて.'),
    kuru: L('来る becomes 来なくて, read こなくて.', '来る thành 来なくて, đọc こなくて.'),
  },
  'te-negative-naide': {
    godan: L('Make the negative (-a row + ない), then add で.', 'Chia thể phủ định (hàng -a + ない) rồi thêm で.'),
    ichidan: L('Drop る and add ないで.', 'Bỏ る rồi thêm ないで.'),
    suru: L('する becomes しないで.', 'する thành しないで.'),
    kuru: L('来る becomes 来ないで, read こないで.', '来る thành 来ないで, đọc こないで.'),
  },
  stem: {
    godan: L(
      'Change the final -u sound to its -i row sound. This is the stem ます attaches to.',
      'Đổi âm cuối hàng -u sang hàng -i. Đây là gốc ghép với ます.',
    ),
    ichidan: L('Just drop る.', 'Chỉ cần bỏ る.'),
    suru: L('The stem of する is し.', 'Gốc của する là し.'),
    kuru: L('The stem of 来る is 来, read き.', 'Gốc của 来る là 来, đọc き.'),
  },
  potential: {
    godan: L(
      'Change the final -u sound to its -e row sound and add る. Potential verbs conjugate as ichidan.',
      'Đổi âm cuối hàng -u sang hàng -e rồi thêm る. Thể khả năng chia tiếp như động từ ichidan.',
    ),
    ichidan: L('Drop る and add られる.', 'Bỏ る rồi thêm られる.'),
    suru: L(
      'する has no regular potential — use the separate verb できる.',
      'する không chia dạng khả năng theo quy tắc; dùng động từ riêng できる.',
    ),
    kuru: L('来る becomes 来られる, read こられる.', '来る thành 来られる, đọc こられる.'),
  },
  passive: {
    godan: L('Change the final -u sound to its -a row sound and add れる.', 'Đổi âm cuối hàng -u sang hàng -a rồi thêm れる.'),
    ichidan: L(
      'Drop る and add られる — identical to the potential; context disambiguates.',
      'Bỏ る rồi thêm られる (giống thể khả năng, phân biệt theo ngữ cảnh).',
    ),
    suru: L('する becomes される.', 'する thành される.'),
    kuru: L('来る becomes 来られる, read こられる.', '来る thành 来られる, đọc こられる.'),
  },
  causative: {
    godan: L('Change the final -u sound to its -a row sound and add せる.', 'Đổi âm cuối hàng -u sang hàng -a rồi thêm せる.'),
    ichidan: L('Drop る and add させる.', 'Bỏ る rồi thêm させる.'),
    suru: L('する becomes させる.', 'する thành させる.'),
    kuru: L('来る becomes 来させる, read こさせる.', '来る thành 来させる, đọc こさせる.'),
  },
  'causative-passive': {
    godan: L(
      'Change the final -u sound to its -a row sound and add せられる.',
      'Đổi âm cuối hàng -u sang hàng -a rồi thêm せられる.',
    ),
    ichidan: L('Drop る and add させられる.', 'Bỏ る rồi thêm させられる.'),
    suru: L('する becomes させられる.', 'する thành させられる.'),
    kuru: L('来る becomes 来させられる, read こさせられる.', '来る thành 来させられる, đọc こさせられる.'),
  },
  volitional: {
    godan: L('Change the final -u sound to its -o row sound and add う.', 'Đổi âm cuối hàng -u sang hàng -o rồi thêm う.'),
    ichidan: L('Drop る and add よう.', 'Bỏ る rồi thêm よう.'),
    suru: L('する becomes しよう.', 'する thành しよう.'),
    kuru: L('来る becomes 来よう, read こよう.', '来る thành 来よう, đọc こよう.'),
  },
  'volitional-polite': {
    godan: L('Make the masu stem and add ましょう.', 'Lấy gốc ます rồi thêm ましょう.'),
    ichidan: L('Drop る and add ましょう.', 'Bỏ る rồi thêm ましょう.'),
    suru: L('する becomes しましょう.', 'する thành しましょう.'),
    kuru: L('来る becomes 来ましょう, read きましょう.', '来る thành 来ましょう, đọc きましょう.'),
  },
  imperative: {
    godan: L(
      'Change the final -u sound to its -e row sound. Blunt — used in commands, signs, and set phrases.',
      'Đổi âm cuối hàng -u sang hàng -e. Sắc thái mạnh, dùng trong ra lệnh, biển báo hoặc cụm cố định.',
    ),
    ichidan: L('Drop る and add ろ.', 'Bỏ る rồi thêm ろ.'),
    suru: L('する becomes しろ.', 'する thành しろ.'),
    kuru: L('来る becomes 来い, read こい.', '来る thành 来い, đọc こい.'),
  },
  prohibitive: {
    godan: L('Add な directly after the dictionary form.', 'Thêm な ngay sau dạng từ điển.'),
    ichidan: L('Add な directly after the dictionary form.', 'Thêm な ngay sau dạng từ điển.'),
    suru: L('する becomes するな.', 'する thành するな.'),
    kuru: L('来る becomes 来るな, read くるな.', '来る thành 来るな, đọc くるな.'),
  },
  'conditional-ba': {
    godan: L('Change the final -u sound to its -e row sound and add ば.', 'Đổi âm cuối hàng -u sang hàng -e rồi thêm ば.'),
    ichidan: L('Drop る and add れば.', 'Bỏ る rồi thêm れば.'),
    suru: L('する becomes すれば.', 'する thành すれば.'),
    kuru: L('来る becomes 来れば, read くれば.', '来る thành 来れば, đọc くれば.'),
  },
  'conditional-tara': {
    godan: L('Make the past tense and add ら.', 'Chia quá khứ rồi thêm ら.'),
    ichidan: L('Drop る and add たら.', 'Bỏ る rồi thêm たら.'),
    suru: L('する becomes したら.', 'する thành したら.'),
    kuru: L('来る becomes 来たら, read きたら.', '来る thành 来たら, đọc きたら.'),
  },
  tai: {
    godan: L(
      'Make the masu stem and add たい. たい forms conjugate like i-adjectives.',
      'Lấy gốc ます rồi thêm たい. Dạng たい chia tiếp như tính từ đuôi い.',
    ),
    ichidan: L('Drop る and add たい.', 'Bỏ る rồi thêm たい.'),
    suru: L('する becomes したい.', 'する thành したい.'),
    kuru: L('来る becomes 来たい, read きたい.', '来る thành 来たい, đọc きたい.'),
  },
}

const EXCEPTIONS: Partial<Record<ConjugationForm, Partial<Record<ClassGroup, string>>>> = {
  negative: {
    godan: L('ある → ない (never あらない).', 'ある → ない (không bao giờ là あらない).'),
  },
  'past-negative': {
    godan: 'ある → なかった.',
  },
  te: {
    godan: L(
      '行く → 行って (not 行いて). 問う・請う → 問うて・請うて.',
      '行く → 行って (không phải 行いて). 問う・請う → 問うて・請うて.',
    ),
  },
  past: {
    godan: L(
      '行く → 行った (not 行いた). 問う・請う → 問うた・請うた.',
      '行く → 行った (không phải 行いた). 問う・請う → 問うた・請うた.',
    ),
  },
  'te-negative': {
    godan: L(
      'ある → なくて. For "without doing so" and negative requests, use the ないで form instead (行かないで).',
      'ある → なくて. Để diễn đạt "mà không làm" hoặc yêu cầu đừng làm, dùng dạng ないで (行かないで).',
    ),
    ichidan: L(
      'For "without doing so" and negative requests, use the ないで form instead (食べないで).',
      'Để diễn đạt "mà không làm" hoặc yêu cầu đừng làm, dùng dạng ないで (食べないで).',
    ),
    suru: L(
      'For "without doing so" and negative requests, use the ないで form instead (しないで).',
      'Để diễn đạt "mà không làm" hoặc yêu cầu đừng làm, dùng dạng ないで (しないで).',
    ),
    kuru: L(
      'For "without doing so" and negative requests, use the ないで form instead (来ないで).',
      'Để diễn đạt "mà không làm" hoặc yêu cầu đừng làm, dùng dạng ないで (来ないで).',
    ),
  },
  'te-negative-naide': {
    godan: L(
      'ある has no ないで form — its negative te is なくて only. For a cause or contrast ("not doing so, (so)…"), use なくて instead.',
      'ある không có dạng ないで, chỉ có なくて. Để chỉ nguyên nhân hoặc tương phản ("vì không làm nên…"), dùng なくて.',
    ),
    ichidan: L(
      'For a cause or contrast ("not doing so, (so)…"), use なくて instead (食べなくて).',
      'Để chỉ nguyên nhân hoặc tương phản ("vì không làm nên…"), dùng なくて (食べなくて).',
    ),
    suru: L(
      'For a cause or contrast ("not doing so, (so)…"), use なくて instead (しなくて).',
      'Để chỉ nguyên nhân hoặc tương phản ("vì không làm nên…"), dùng なくて (しなくて).',
    ),
    kuru: L(
      'For a cause or contrast ("not doing so, (so)…"), use なくて instead (来なくて).',
      'Để chỉ nguyên nhân hoặc tương phản ("vì không làm nên…"), dùng なくて (来なくて).',
    ),
  },
  potential: {
    ichidan: L(
      'Colloquial speech often drops ら (ら抜き): 食べれる — the standard form is 食べられる.',
      'Trong khẩu ngữ hay lược bỏ ら (ら抜き) thành 食べれる, dạng chuẩn là 食べられる.',
    ),
    godan: L('ある has no potential form.', 'ある không có thể khả năng.'),
  },
  'causative-passive': {
    godan: L(
      'A shorter される form is common in speech (書かされる) — but never for verbs ending in す.',
      'Trong văn nói hay dùng dạng rút gọn される (書かされる), trừ động từ kết thúc bằng す.',
    ),
  },
  imperative: {
    ichidan: 'くれる → くれ.',
    godan: L(
      'Honorific verbs use the い-stem instead: くださる → ください, なさる → なさい.',
      'Động từ kính ngữ dùng gốc い: くださる → ください, なさる → なさい.',
    ),
  },
  'non-past-polite': {
    godan: L(
      'Honorific verbs take an い-stem: くださる → くださいます, いらっしゃる → いらっしゃいます.',
      'Động từ kính ngữ dùng gốc い: くださる → くださいます, いらっしゃる → いらっしゃいます.',
    ),
  },
}

/** "〜く → 〜かない" for the specific godan row of this verb class. */
function godanPattern(cls: GodanClass, form: ConjugationForm): string {
  const suffix = godanSuffix(cls, form)
  if (suffix === null) return '—'
  return `〜${GODAN_ENDINGS[cls].dict} → 〜${suffix || L('(stem)', '(gốc)')}`
}

const ICHIDAN_PATTERNS: Record<ConjugationForm, string> = {
  'non-past': L('〜る (unchanged)', '〜る (giữ nguyên)'),
  'non-past-polite': '〜る → 〜ます',
  negative: '〜る → 〜ない',
  'negative-polite': '〜る → 〜ません',
  past: '〜る → 〜た',
  'past-polite': '〜る → 〜ました',
  'past-negative': '〜る → 〜なかった',
  'past-negative-polite': '〜る → 〜ませんでした',
  te: '〜る → 〜て',
  'te-negative': '〜る → 〜なくて',
  'te-negative-naide': '〜る → 〜ないで',
  stem: '〜る → 〜',
  potential: '〜る → 〜られる',
  passive: '〜る → 〜られる',
  causative: '〜る → 〜させる',
  'causative-passive': '〜る → 〜させられる',
  volitional: '〜る → 〜よう',
  'volitional-polite': '〜る → 〜ましょう',
  imperative: '〜る → 〜ろ',
  prohibitive: '〜る → 〜るな',
  'conditional-ba': '〜る → 〜れば',
  'conditional-tara': '〜る → 〜たら',
  tai: '〜る → 〜たい',
}

const SURU_PATTERNS: Record<ConjugationForm, string> = {
  'non-past': L('する (unchanged)', 'する (giữ nguyên)'),
  'non-past-polite': 'する → します',
  negative: 'する → しない',
  'negative-polite': 'する → しません',
  past: 'する → した',
  'past-polite': 'する → しました',
  'past-negative': 'する → しなかった',
  'past-negative-polite': 'する → しませんでした',
  te: 'する → して',
  'te-negative': 'する → しなくて',
  'te-negative-naide': 'する → しないで',
  stem: 'する → し',
  potential: 'する → できる',
  passive: 'する → される',
  causative: 'する → させる',
  'causative-passive': 'する → させられる',
  volitional: 'する → しよう',
  'volitional-polite': 'する → しましょう',
  imperative: 'する → しろ',
  prohibitive: 'する → するな',
  'conditional-ba': 'する → すれば',
  'conditional-tara': 'する → したら',
  tai: 'する → したい',
}

const KURU_PATTERNS: Record<ConjugationForm, string> = {
  'non-past': L('来る（くる） (unchanged)', '来る（くる） (giữ nguyên)'),
  'non-past-polite': '来る → 来ます（きます）',
  negative: '来る → 来ない（こない）',
  'negative-polite': '来る → 来ません（きません）',
  past: '来る → 来た（きた）',
  'past-polite': '来る → 来ました（きました）',
  'past-negative': '来る → 来なかった（こなかった）',
  'past-negative-polite': '来る → 来ませんでした（きませんでした）',
  te: '来る → 来て（きて）',
  'te-negative': '来る → 来なくて（こなくて）',
  'te-negative-naide': '来る → 来ないで（こないで）',
  stem: '来る → 来（き）',
  potential: '来る → 来られる（こられる）',
  passive: '来る → 来られる（こられる）',
  causative: '来る → 来させる（こさせる）',
  'causative-passive': '来る → 来させられる（こさせられる）',
  volitional: '来る → 来よう（こよう）',
  'volitional-polite': '来る → 来ましょう（きましょう）',
  imperative: '来る → 来い（こい）',
  prohibitive: '来る → 来るな（くるな）',
  'conditional-ba': '来る → 来れば（くれば）',
  'conditional-tara': '来る → 来たら（きたら）',
  tai: '来る → 来たい（きたい）',
}

export function getRule(form: ConjugationForm, verbClass: VerbClass): RuleCard {
  const group = classGroup(verbClass)
  let pattern: string
  switch (group) {
    case 'godan':
      pattern = godanPattern(verbClass as GodanClass, form)
      break
    case 'ichidan':
      pattern = ICHIDAN_PATTERNS[form]
      break
    case 'suru':
      pattern = SURU_PATTERNS[form]
      break
    case 'kuru':
      pattern = KURU_PATTERNS[form]
      break
  }
  return {
    form,
    group,
    title: L(`${FORM_LABELS[form].label} — ${GROUP_TITLES[group]}`, `${FORM_LABELS[form].label}: ${GROUP_TITLES[group]}`),
    pattern,
    explanation: EXPLANATIONS[form][group],
    exceptions: EXCEPTIONS[form]?.[group],
  }
}
