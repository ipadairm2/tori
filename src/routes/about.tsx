import { createFileRoute, Link } from '@tanstack/react-router'
import meta from '@/data/meta.json'
import { L } from '@/lib/lang'

export const Route = createFileRoute('/about')({
  component: AboutPage,
})

const SOURCES = [
  {
    name: L('JMdict (via jmdict-simplified)', 'JMdict (qua jmdict-simplified)'),
    href: 'https://www.edrdg.org/jmdict/j_jmdict.html',
    license: L('EDRDG licence (CC BY-SA compatible)', 'Giấy phép EDRDG (tương thích CC BY-SA)'),
    licenseHref: 'https://www.edrdg.org/edrdg/licence.html',
    what: L(
      'Every word entry — readings, verb classes, transitivity, translations. JLPT-listed words are bundled; the full dictionary loads on demand ("Beyond" level).',
      'Toàn bộ mục từ: cách đọc, nhóm động từ, tha/tự động từ và nghĩa. Các từ trong danh sách JLPT được gói sẵn; từ điển đầy đủ tải theo yêu cầu (mức "Mở rộng").',
    ),
  },
  {
    name: 'JMnedict / ENAMDICT',
    href: 'https://www.edrdg.org/enamdict/enamdict_doc.html',
    license: L('EDRDG licence', 'Giấy phép EDRDG'),
    licenseHref: 'https://www.edrdg.org/edrdg/licence.html',
    what: L(
      'The Names page: 740k+ proper names (surnames, given names, places, companies…).',
      'Trang Tên riêng: hơn 740k tên người, họ, địa danh, công ty…',
    ),
  },
  {
    name: L('KANJIDIC2 (via jmdict-simplified)', 'KANJIDIC2 (qua jmdict-simplified)'),
    href: 'https://www.edrdg.org/wiki/index.php/KANJIDIC_Project',
    license: 'CC BY-SA 4.0 (EDRDG)',
    licenseHref: 'https://www.edrdg.org/edrdg/licence.html',
    what: L(
      'Kanji meanings, readings, stroke counts, grades, frequency.',
      'Nghĩa, âm đọc, số nét, cấp học và tần suất của Kanji.',
    ),
  },
  {
    name: 'JmdictFurigana',
    href: 'https://github.com/Doublevil/JmdictFurigana',
    license: L('Same terms as JMdict (EDRDG)', 'Điều khoản tương tự JMdict (EDRDG)'),
    licenseHref: 'https://github.com/Doublevil/JmdictFurigana#license',
    what: L('Per-character furigana segmentation.', 'Tách furigana theo từng chữ.'),
  },
  {
    name: L('Tanaka Corpus / Tatoeba example sentences', 'Kho câu ví dụ Tanaka Corpus / Tatoeba'),
    href: 'https://tatoeba.org/',
    license: 'CC BY 2.0 FR',
    licenseHref: 'https://creativecommons.org/licenses/by/2.0/fr/',
    what: L('Japanese–English example sentences.', 'Câu ví dụ song ngữ Nhật - Anh.'),
  },
  {
    name: L(
      'JLPT word lists (elzup/jlpt-word-list & stephenmk/yomitan-jlpt-vocab, based on Jonathan Waller’s lists)',
      'Danh sách từ vựng JLPT (elzup/jlpt-word-list & stephenmk/yomitan-jlpt-vocab, theo danh sách của Jonathan Waller)',
    ),
    href: 'https://github.com/stephenmk/yomitan-jlpt-vocab',
    license: 'CC BY (tanos.co.uk)',
    licenseHref: 'http://www.tanos.co.uk/jlpt/sharing/',
    what: L(
      'JLPT level assignment; the yomitan lists add exact JMdict entry ids.',
      'Phân cấp độ JLPT; danh sách yomitan bổ sung mã mục từ JMdict chính xác.',
    ),
  },
  {
    name: L(
      'JLPT kanji levels (davidluzgouveia/kanji-data, based on Jonathan Waller’s lists)',
      'Cấp độ Kanji JLPT (davidluzgouveia/kanji-data, theo danh sách của Jonathan Waller)',
    ),
    href: 'https://github.com/davidluzgouveia/kanji-data',
    license: 'MIT / CC BY (tanos.co.uk)',
    licenseHref: 'https://github.com/davidluzgouveia/kanji-data/blob/master/LICENSE',
    what: L(
      'Modern five-level (N5–N1) JLPT tags per kanji — KANJIDIC2 itself only carries the pre-2010 four-level scale.',
      'Gắn nhãn JLPT 5 cấp độ hiện đại (N5–N1) cho từng Kanji, vì bản thân KANJIDIC2 chỉ có thang 4 cấp trước năm 2010.',
    ),
  },
  {
    name: 'KRADFILE',
    href: 'https://www.edrdg.org/krad/kradinf.html',
    license: L('EDRDG licence', 'Giấy phép EDRDG'),
    licenseHref: 'https://www.edrdg.org/edrdg/licence.html',
    what: L('Kanji component (radical) decomposition.', 'Phân tách bộ thủ (thành phần) của Kanji.'),
  },
  {
    name: 'KanjiVG (© Ulrich Apel)',
    href: 'https://kanjivg.tagaini.net/',
    license: 'CC BY-SA 3.0',
    licenseHref: 'https://creativecommons.org/licenses/by-sa/3.0/',
    what: L(
      'Kanji stroke-order diagrams (the numbered frame strips on kanji pages).',
      'Sơ đồ thứ tự nét viết Kanji (dãy khung đánh số trên trang chi tiết Kanji).',
    ),
  },
  {
    name: 'KanjiDictVN (trungnt2910)',
    href: 'https://github.com/trungnt2910/KanjiDictVN',
    license: 'MIT',
    licenseHref: 'https://github.com/trungnt2910/KanjiDictVN/blob/master/LICENSE',
    what: L(
      'Sino-Vietnamese (Hán Việt) readings across all JLPT and Beyond-tier kanji, plus Vietnamese glosses for Beyond-tier kanji.',
      'Âm Hán Việt cho toàn bộ Kanji các cấp JLPT và mở rộng, cùng giải nghĩa tiếng Việt cho nhóm Kanji mở rộng.',
    ),
  },
  {
    name: L('Unicode Unihan Database', 'Cơ sở dữ liệu Unicode Unihan'),
    href: 'https://www.unicode.org/reports/tr38/',
    license: L('Unicode License v3', 'Giấy phép Unicode v3'),
    licenseHref: 'https://www.unicode.org/license.txt',
    what: L(
      'Supplementary Sino-Vietnamese readings (kVietnamese) and traditional/shinjitai variant mappings (Unihan_Variants).',
      'Bổ sung âm Hán Việt (kVietnamese) và ánh xạ chữ dị thể/tân tự thể (Unihan_Variants).',
    ),
  },
  {
    name: 'kuromoji.js + IPADIC',
    href: 'https://github.com/takuyaa/kuromoji.js',
    license: L('Apache-2.0 + IPADIC licence', 'Apache-2.0 + giấy phép IPADIC'),
    licenseHref: '/kuromoji/NOTICE.md',
    what: L(
      'Morphological analysis: example-sentence furigana at build time, and the sentence parser’s optional "Smart Parsing" mode (the IPADIC dictionary downloads on first use; its licence notice ships alongside it).',
      'Phân tích hình thái học: tạo furigana cho câu ví dụ khi đóng gói và chế độ "Phân tích thông minh" tùy chọn ở trình phân tích câu (từ điển IPADIC tải ở lần dùng đầu kèm thông báo bản quyền).',
    ),
  },
  {
    name: L(
      'tesseract-wasm + Tesseract tessdata_fast models',
      'tesseract-wasm + mô hình Tesseract tessdata_fast',
    ),
    href: 'https://github.com/robertknight/tesseract-wasm',
    license: 'BSD-2-Clause + Apache-2.0',
    licenseHref: '/ocr/NOTICE.md',
    what: L(
      'The sentence parser’s optional "Scan Image" mode: on-device image-to-text (engine and Japanese/English models download on first use; images never leave the browser).',
      'Chế độ "Quét ảnh" tùy chọn ở trình phân tích câu: nhận dạng chữ trực tiếp trên thiết bị (bộ máy và mô hình Nhật/Anh tải ở lần dùng đầu; ảnh không rời khỏi trình duyệt).',
    ),
  },
  {
    name: 'JetBrains Mono',
    href: 'https://www.jetbrains.com/lp/mono/',
    license: 'SIL Open Font License 1.1 (OFL)',
    licenseHref: '/fonts/OFL.txt',
    what: L(
      'Self-hosted monospace typeface (Regular, Medium, Bold) used as the default Latin UI font when a local JetBrainsMono Nerd Font is not installed.',
      'Phông chữ đơn cách tự lưu trữ (Regular, Medium, Bold) dùng làm phông giao diện mặc định khi máy chưa cài JetBrainsMono Nerd Font.',
    ),
  },
  {
    name: 'Inter Tight',
    href: 'https://github.com/googlefonts/inter',
    license: 'SIL Open Font License 1.1 (OFL)',
    licenseHref: 'https://openfontlicense.org/',
    what: L('Self-hosted neo-grotesque typeface used for headings.', 'Phông chữ tự lưu trữ dùng cho các tiêu đề.'),
  },
] as const

const FURTHER_REFERENCES = [
  { name: 'JMdict-EDICT project', href: 'https://www.edrdg.org/wiki/index.php/JMdict-EDICT_Dictionary_Project' },
  { name: 'KANJIDIC project', href: 'https://www.edrdg.org/wiki/index.php/KANJIDIC_Project' },
  { name: 'Tatoeba', href: 'https://tatoeba.org/' },
  {
    name: L(
      'Jreibun (example sentences — planned; its dataset is not yet published)',
      'Jreibun (câu ví dụ, dự kiến bổ sung khi bộ dữ liệu được công bố)',
    ),
    href: 'https://www.tufs.ac.jp/ts/personal/SUZUKI_Tomomi/jreibun/index-jreibun.html',
  },
  { name: 'kanji.org', href: 'https://www.kanji.org/' },
] as const

function AboutPage() {
  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-semibold">{L('About', 'Giới thiệu')}</h1>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        {L(
          <>
            Tori is a Japanese study app: a textbook course, JLPT exam practice and a
            dictionary with a conjugation trainer. There is no account requirement and no server database — your
            study progress is stored in this browser and can be exported from
            Settings. Optionally, Settings can connect your own Google Drive to
            sync progress across devices: the app then talks to Google directly
            from your browser using the narrow drive.file permission (it can only
            see the files it created), keeps the data in a visible{' '}
            <span className="text-foreground">My Drive › Tori</span> folder
            that shouldn&apos;t be moved or edited by hand, and nothing ever
            passes through a Tori server — there isn&apos;t one. Full
            details, disclaimers, and legal notes:{' '}
            <Link
              to="/cloud-sync"
              className="text-primary underline-offset-2 hover:underline"
            >
              Cloud Sync — How It Works &amp; Privacy
            </Link>
            .
          </>,
          <>
            Tori là ứng dụng học tiếng Nhật gồm giáo trình bài học, luyện đề JLPT
            và từ điển kèm luyện chia động từ. Không cần tài khoản và không có
            máy chủ dữ liệu: tiến độ học của bạn được lưu ngay trong trình duyệt
            và có thể xuất ra tệp từ phần Cài đặt. Bạn cũng có thể kết nối Google
            Drive cá nhân trong Cài đặt để đồng bộ giữa các thiết bị: ứng dụng
            kết nối trực tiếp từ trình duyệt tới Google với quyền hạn hẹp drive.file
            (chỉ thấy tệp do chính nó tạo), lưu dữ liệu trong thư mục{' '}
            <span className="text-foreground">My Drive › Tori</span> (không nên tự
            di chuyển hay chỉnh sửa), và không gửi gì qua máy chủ của Tori vì hoàn
            toàn không có máy chủ. Chi tiết, miễn trừ và lưu ý pháp lý xem tại:{' '}
            <Link
              to="/cloud-sync"
              className="text-primary underline-offset-2 hover:underline"
            >
              Đồng bộ đám mây: Cách hoạt động &amp; Quyền riêng tư
            </Link>
            .
          </>,
        )}
      </p>

      <h2 className="mt-8 text-lg font-semibold">
        {L('Data sources & licences', 'Nguồn dữ liệu & giấy phép')}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        {L(
          <>
            This site uses the{' '}
            <a className="text-primary underline-offset-2 hover:underline" href="https://www.edrdg.org/">
              Electronic Dictionary Research and Development Group
            </a>
            &apos;s JMdict and KANJIDIC dictionary files in accordance with the
            Group&apos;s licence. Dataset generated {meta.generated}.
          </>,
          <>
            Trang này sử dụng các tệp từ điển JMdict và KANJIDIC của{' '}
            <a className="text-primary underline-offset-2 hover:underline" href="https://www.edrdg.org/">
              Electronic Dictionary Research and Development Group
            </a>{' '}
            theo đúng giấy phép của nhóm. Bộ dữ liệu được tạo ngày {meta.generated}.
          </>,
        )}
      </p>
      <ul className="mt-4 space-y-4">
        {SOURCES.map((s) => (
          <li key={s.name} className="rounded-lg border p-3 text-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <a
                className="font-medium text-primary underline-offset-2 hover:underline"
                href={s.href}
                target="_blank"
                rel="noreferrer"
              >
                {s.name}
              </a>
              <a
                className="text-xs text-muted-foreground underline-offset-2 hover:underline"
                href={s.licenseHref}
                target="_blank"
                rel="noreferrer"
              >
                {s.license}
              </a>
            </div>
            <p className="mt-1 text-muted-foreground">{s.what}</p>
          </li>
        ))}
      </ul>

      <h2 className="mt-8 text-lg font-semibold">
        {L('Further references', 'Tài liệu tham khảo thêm')}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        {L(
          'Projects consulted for verification, and planned future sources:',
          'Các dự án được đối chiếu kiểm tra và nguồn dự kiến bổ sung:',
        )}
      </p>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {FURTHER_REFERENCES.map((r) => (
          <li key={r.name}>
            <a
              className="text-primary underline-offset-2 hover:underline"
              href={r.href}
              target="_blank"
              rel="noreferrer"
            >
              {r.name}
            </a>
          </li>
        ))}
      </ul>

      <h2 className="mt-8 text-lg font-semibold">
        {L("This app's licence", 'Giấy phép của ứng dụng')}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        {L(
          <>
            Tori&apos;s source code is MIT-licensed and derives from nihongo mono,
            © 2026 Stefanus Ndaru Wedhatama. The generated
            dictionary data it serves remains under the licences of its sources:
            CC BY-SA 4.0 (EDRDG licence) for everything derived from JMdict,
            JMnedict, KANJIDIC2, and KRADFILE, and CC BY-SA 3.0 for the KanjiVG
            stroke-order data — see the repository&apos;s LICENSE and
            LICENSE-DATA files for the exact per-directory breakdown. The
            Grammar Points explanations, formation structures, pitfalls, and
            example sentences are original content written for this app (MIT,
            like the code); only the inventory of which grammar points exist at
            each JLPT level was cross-referenced against public JLPT study
            lists.
          </>,
          <>
            Mã nguồn của Tori phát hành theo giấy phép MIT và kế thừa từ nihongo
            mono, © 2026 Stefanus Ndaru Wedhatama. Dữ liệu từ điển được tạo ra
            vẫn tuân theo giấy phép của từng nguồn: CC BY-SA 4.0 (giấy phép
            EDRDG) cho dữ liệu từ JMdict, JMnedict, KANJIDIC2 và KRADFILE, và CC
            BY-SA 3.0 cho dữ liệu thứ tự nét KanjiVG (xem tệp LICENSE và
            LICENSE-DATA trong kho mã nguồn để biết chi tiết từng thư mục). Phần
            giải thích Ngữ pháp, cấu trúc, lỗi hay gặp và câu ví dụ là nội dung
            biên soạn riêng cho ứng dụng này (giấy phép MIT như mã nguồn); chỉ
            danh mục điểm ngữ pháp theo cấp độ JLPT được đối chiếu từ các danh
            sách ôn thi công khai.
          </>,
        )}
      </p>

      <h2 className="mt-8 text-lg font-semibold">
        {L('A note on JLPT levels', 'Lưu ý về cấp độ JLPT')}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        {L(
          'There are no official public JLPT vocabulary lists since 2010. The levels shown here are community estimates — treat them as a rough difficulty guide, not a promise about exam content.',
          'Từ năm 2010 không còn danh sách từ vựng JLPT chính thức công khai. Các cấp độ hiển thị ở đây là ước lượng từ cộng đồng, chỉ mang tính tham khảo độ khó chứ không đảm bảo nội dung đề thi.',
        )}
      </p>
    </div>
  )
}
