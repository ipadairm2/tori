import { Link, type LinkProps } from '@tanstack/react-router'
import {
  ArrowLeftRight,
  Blocks,
  BookA,
  BookOpenText,
  ChartNoAxesColumn,
  Globe,
  GraduationCap,
  Library,
  NotebookText,
  ScanText,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { L } from '@/lib/lang'

/**
 * Homepage shortcut cards: Essentials (the two main features), then the
 * navbar's Tools and Language dropdowns (in that owner-specified order),
 * so everything is reachable without opening the navbar menus.
 */
interface Entry {
  to: LinkProps['to']
  label: string
  description: string
  icon?: LucideIcon
  /** a Japanese glyph tile instead of a lucide icon */
  glyph?: string
}

const ESSENTIALS: Entry[] = [
  {
    to: '/course',
    label: L('Course', 'Giáo trình'),
    description: L('33 textbook chapters: words, grammar, kanji, reading', '33 bài học: từ vựng, ngữ pháp, kanji, đọc hiểu'),
    glyph: '課',
  },
  {
    to: '/reading',
    label: L('Reading', 'Đọc hiểu'),
    description: L('Chapter readings with sentence breakdowns', 'Bài đọc theo giáo trình kèm phân tích câu'),
    glyph: '読',
  },
  {
    to: '/exams',
    label: L('Exams', 'Đề thi'),
    description: L('JLPT N4 papers, Dec 2026 critical revision, mistakes', 'Đề JLPT N4, ôn tập kỳ 12/2026, lỗi sai'),
    glyph: '試',
  },
  {
    to: '/dictionary',
    label: L('Dictionary', 'Từ điển'),
    description: L('Every verb and vocabulary word in one searchable table', 'Toàn bộ động từ và từ vựng trong một bảng tra cứu'),
    icon: BookOpenText,
  },
  {
    to: '/kanji',
    label: 'Kanji',
    description: L('Readings, meanings, and stroke order by JLPT level', 'Âm đọc, nghĩa và thứ tự nét theo cấp độ JLPT'),
    glyph: '漢',
  },
]

const TOOLS: Entry[] = [
  {
    to: '/parser',
    label: L('Sentence Parser', 'Phân tích câu'),
    description: L('Break down and translate a sentence', 'Tách từ và dịch câu tiếng Nhật'),
    icon: ScanText,
  },
  {
    to: '/quiz',
    label: L('Quiz', 'Luyện tập'),
    description: L('Practice conjugations and vocabulary', 'Luyện chia động từ và từ vựng'),
    icon: GraduationCap,
  },
  {
    to: '/progress',
    label: L('Progress', 'Tiến độ'),
    description: L('Streaks, accuracy, and weak spots', 'Chuỗi ngày, độ chính xác và điểm yếu'),
    icon: ChartNoAxesColumn,
  },
]

const LANGUAGE: Entry[] = [
  {
    to: '/verbs',
    label: L('Verb Vocabulary', 'Từ vựng động từ'),
    description: L('Every conjugation of every JLPT verb', 'Các thể chia của mọi động từ JLPT'),
    icon: BookA,
  },
  {
    to: '/vocab',
    label: L('Non-Verb Vocabulary', 'Từ vựng khác'),
    description: L('Nouns, adjectives, adverbs, and more', 'Danh từ, tính từ, trạng từ và nhiều loại khác'),
    icon: Library,
  },
  {
    to: '/vocab/antonyms',
    label: L('Antonyms', 'Từ trái nghĩa'),
    description: L('Adjectives learned in opposite pairs', 'Học tính từ theo cặp trái nghĩa'),
    icon: ArrowLeftRight,
  },
  {
    to: '/grammar',
    label: L('Grammar Points', 'Ngữ pháp'),
    description: L('Every JLPT grammar pattern explained', 'Giải thích các mẫu ngữ pháp JLPT'),
    icon: Blocks,
  },
  {
    to: '/names',
    label: L('Proper Names', 'Tên riêng'),
    description: L('Search 743k names and places', 'Tìm 743k tên người và địa danh'),
    icon: Users,
  },
  {
    to: '/reference',
    label: L('Reference', 'Tra cứu'),
    description: L('Transitivity pairs, usage, homophones', 'Cặp tha/tự động từ, cách dùng, từ đồng âm'),
    icon: ArrowLeftRight,
  },
  {
    to: '/cheatsheet',
    label: L('Cheatsheet', 'Tóm tắt'),
    description: L('Skimmable summaries for quick recall', 'Bảng tóm tắt ngắn gọn để nhớ nhanh'),
    icon: NotebookText,
  },
  {
    to: '/resources',
    label: L('Resources', 'Tài liệu'),
    description: L('Hand-picked sites for learning Japanese', 'Các trang web chọn lọc để học tiếng Nhật'),
    icon: Globe,
  },
]

function CardGrid({ title, entries }: { title: string; entries: Entry[] }) {
  return (
    <section>
      <h2 className="mb-2.5 text-lg font-semibold">{title}</h2>
      <div className="indexed grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {entries.map(({ to, label, description, icon: Icon, glyph }) => (
          <Link
            key={to}
            to={to}
            className="fx flex items-center gap-3 rounded-lg border p-3.5"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
              {Icon ? (
                <Icon className="size-4.5" />
              ) : (
                <span lang="ja" className="text-lg leading-none font-medium">
                  {glyph}
                </span>
              )}
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-medium">{label}</span>
              <span className="block truncate text-xs text-muted-foreground">{description}</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  )
}

export function QuickAccess() {
  return (
    <div className="space-y-8">
      <CardGrid title={L('Essentials', 'Cơ bản')} entries={ESSENTIALS} />
      <CardGrid title={L('Tools', 'Công cụ')} entries={TOOLS} />
      <CardGrid title={L('Language', 'Ngôn ngữ')} entries={LANGUAGE} />
    </div>
  )
}
