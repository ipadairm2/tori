import { createFileRoute } from '@tanstack/react-router'
import { ExternalLink } from 'lucide-react'
import { L } from '@/lib/lang'

export const Route = createFileRoute('/resources')({
  component: ResourcesPage,
})

/** External sites that complement the app — name, what it is, link. */
const RESOURCES: { name: string; href: string; what: string }[] = [
  {
    name: 'Japanese Verb Conjugator',
    href: 'https://www.japaneseverbconjugator.com/',
    what: L(
      'Type any verb and get its full conjugation table — a quick second opinion on any form, with usage notes per conjugation.',
      'Nhập bất kỳ động từ nào để xem đủ bảng chia, giúp đối chiếu nhanh từng thể kèm ghi chú cách dùng.',
    ),
  },
  {
    name: 'Jisho',
    href: 'https://jisho.org/',
    what: L(
      'The classic online Japanese–English dictionary. Search by kanji, kana, romaji, English, radicals, or even by drawing a kanji; example sentences and audio included.',
      'Từ điển Nhật - Anh trực tuyến quen thuộc. Tra theo kanji, kana, romaji, tiếng Anh, bộ thủ hoặc vẽ nét; có câu ví dụ và âm thanh.',
    ),
  },
  {
    name: 'Takoboto',
    href: 'https://takoboto.jp/',
    what: L(
      'A clean JMdict-based dictionary with per-word conjugation tables and example sentences — also an excellent offline app on Android and Windows.',
      'Từ điển gọn nhẹ dùng dữ liệu JMdict với bảng chia cho từng từ và câu ví dụ, có cả ứng dụng ngoại tuyến tốt trên Android và Windows.',
    ),
  },
  {
    name: 'Tofugu',
    href: 'https://www.tofugu.com/',
    what: L(
      'In-depth articles on Japanese grammar, kana and kanji learning methods, and honest reviews of study resources — from the team behind WaniKani.',
      'Bài viết chuyên sâu về ngữ pháp, phương pháp học kana và kanji, cùng đánh giá tài liệu học từ đội ngũ WaniKani.',
    ),
  },
  {
    name: 'The Tiny Wisdom — Japanese',
    href: 'https://japanese.thetinywisdom.com/',
    what: L(
      'A compact, well-structured guide to the verb groups and conjugation forms (the inspiration for this app’s Japanese Verb Summary cheatsheet), with drills to practice them.',
      'Tài liệu ngắn gọn, mạch lạc về các nhóm động từ và thể chia (nguồn cảm hứng cho phần tóm tắt động từ của ứng dụng), kèm bài luyện tập.',
    ),
  },
  {
    name: 'Kotoba',
    href: 'https://kotoba.meganeko.dev/',
    what: L(
      'Japanese through interactive readings — dialogues, news pieces, emails, and diary entries built around real-life scenarios like job interviews and making plans. Explanations are in Indonesian.',
      'Học tiếng Nhật qua bài đọc tương tác như hội thoại, tin tức, email và nhật ký theo tình huống thực tế (phỏng vấn, lên kế hoạch). Giải thích bằng tiếng Indonesia.',
    ),
  },
  {
    name: 'JLPT Sensei',
    href: 'https://jlptsensei.com/',
    what: L(
      'JLPT-focused grammar, vocabulary, and kanji lists for every level N5–N1, each grammar point with meaning, structure, and example sentences.',
      'Tổng hợp ngữ pháp, từ vựng và kanji theo cấp độ JLPT N5–N1, mỗi điểm ngữ pháp có nghĩa, cấu trúc và câu ví dụ.',
    ),
  },
  {
    name: 'MLC Japanese (Meguro Language Center)',
    href: 'https://www.mlcjapanese.co.jp/',
    what: L(
      'Free printable PDF study materials from a Tokyo language school — kana/kanji worksheets, vocabulary drills, and JLPT practice sheets.',
      'Tài liệu PDF miễn phí để in từ trường Nhật ngữ ở Tokyo: phiếu tập viết kana/kanji, bài tập từ vựng và đề luyện JLPT.',
    ),
  },
  {
    name: 'Japanese Test 4 You',
    href: 'https://japanesetest4you.com/',
    what: L(
      'Free JLPT practice: grammar and vocabulary lists, flashcards, and mock tests for every level, organized N5–N1.',
      'Luyện JLPT miễn phí: danh sách ngữ pháp và từ vựng, thẻ ghi nhớ và đề thi thử cho mọi cấp độ N5–N1.',
    ),
  },
  {
    name: "Let's Challenge JLPT",
    href: 'https://challenge-jlpt.com/',
    what: L(
      'A free, no-signup JLPT question bank — thousands of vocabulary, grammar, and kanji-reading drills across N5–N1, plus a quick level-check placement test.',
      'Ngân hàng câu hỏi JLPT miễn phí không cần đăng ký với hàng nghìn bài tập từ vựng, ngữ pháp, đọc kanji N5–N1 và bài kiểm tra xếp trình độ nhanh.',
    ),
  },
]

function ResourcesPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">{L('Resources', 'Tài liệu')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {L(
            'Hand-picked external sites that pair well with this app — dictionaries for cross-checking, grammar guides for the why, and JLPT practice material. All links open in a new tab.',
            'Các trang web chọn lọc bổ trợ tốt cho ứng dụng: từ điển để tra cứu đối chiếu, bài giải thích ngữ pháp và tài liệu luyện thi JLPT. Mọi liên kết mở trong tab mới.',
          )}
        </p>
      </div>

      <ul className="indexed space-y-3">
        {RESOURCES.map((r) => (
          <li key={r.href}>
            <a
              href={r.href}
              target="_blank"
              rel="noopener noreferrer"
              className="fx block rounded-lg border p-4"
            >
              {/* wrap: name + a long hostname overflow narrow phones at the
                  larger font-size settings */}
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                <span className="font-semibold">{r.name}</span>
                <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                  {new URL(r.href).hostname.replace(/^www\./, '')}
                  <ExternalLink className="size-3" />
                </span>
              </div>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{r.what}</p>
            </a>
          </li>
        ))}
      </ul>

      <p className="text-xs text-muted-foreground">
        {L(
          'These are independent sites — content and availability are theirs. Data sources used by this app itself are credited on the About page.',
          'Đây là các trang web độc lập, nội dung và tình trạng hoạt động do các trang đó quản lý. Nguồn dữ liệu của ứng dụng được ghi nhận tại trang Giới thiệu.',
        )}
      </p>
    </div>
  )
}
