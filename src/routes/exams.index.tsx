import { createFileRoute, Link } from '@tanstack/react-router'
import { loadExamManifest } from '@/lib/tori/loader'
import type { ExamSectionCode } from '@/lib/tori/exam-types'
import { L } from '@/lib/lang'
import { useT } from '@/lib/tori/gloss'
import { attemptKey, useExamStore } from '@/lib/exams/store'
import { SECTION_LABELS } from '@/lib/exams/scoring'
import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import { ExamShell } from '@/components/exams/ExamShell'
import { EntityPreview } from '@/components/preview/EntityPreview'

export const Route = createFileRoute('/exams/')({
  loader: loadExamManifest,
  component: ExamsPage,
})

const SECTION_STRUCTURE: Record<ExamSectionCode, string> = {
  vocab: L(
    'M1 Kanji Reading · M2 Writing · M3 Context · M4 Paraphrase · M5 Usage',
    'M1 Đọc Kanji · M2 Viết Kanji · M3 Ngữ cảnh · M4 Đồng nghĩa · M5 Cách dùng',
  ),
  grammar: L(
    'M1 Grammar Form · M2 Star Ordering ★ · M3 Passage Cloze',
    'M1 Chọn ngữ pháp · M2 Sắp xếp câu ★ · M3 Điền đoạn văn',
  ),
  reading: L(
    'M4 Short Passages · M5 Medium Passage · M6 Info Retrieval',
    'M4 Đoạn ngắn · M5 Đoạn trung · M6 Tìm kiếm thông tin',
  ),
  listening: L(
    'M1 Task · M2 Key Points · M3 Utterance · M4 Quick Response',
    'M1 Nhiệm vụ · M2 Điểm chính · M3 Lời nói · M4 Phản xạ nhanh',
  ),
}

function ExamsPage() {
  const manifest = Route.useLoaderData(),
    t = useT()
  const { attempts, mistakes } = useExamStore((s) => s)
  const mistakeCount = Object.keys(mistakes).length
  return (
    <ExamShell title={L('JLPT Exams', 'Đề thi JLPT')}>
      <div className="indexed grid gap-2 sm:grid-cols-2">
        <EntityPreview
          target={{
            kind: 'section',
            title: L('JLPT N4 One-Day Cram Sheet', 'Ôn tập cấp tốc JLPT N4 trong 1 ngày'),
            badge: L('Cram Sheet', 'Ôn cấp tốc'),
            summary: L(
              'All-in-one last-day N4 sweep with Self-Test recall mode and progress tracking.',
              'Bảng ôn N4 tổng hợp cho ngày cuối kèm chế độ Tự kiểm tra và theo dõi tiến độ.',
            ),
            highlights: [
              L(
                '189 N4 grammar patterns with pitfalls & examples',
                '189 mẫu ngữ pháp N4 kèm bẫy dễ nhầm & ví dụ',
              ),
              L(
                '166 N4 kanji with exam words & furigana sentences',
                '166 Kanji N4 kèm Hán Việt, từ ghép & câu ví dụ có furigana',
              ),
              L(
                'Full N4 vocab, verbs & 172 Katakana loanwords with source words',
                'Toàn bộ từ vựng, động từ N4 & 172 từ Katakana kèm từ gốc',
              ),
              L(
                'Keigo table, transitivity pairs & exam-morning checklist',
                'Bảng Kính ngữ, cặp tự – tha động từ & danh sách sáng ngày thi',
              ),
            ],
          }}
        >
          <Link
            preload={false}
            to="/cheatsheet/n4-cram"
            className="fx rounded-lg border p-3 sm:col-span-2"
          >
            <h2 className="font-medium">
              {L('JLPT N4 One-Day Cram Sheet', 'Ôn tập cấp tốc JLPT N4 trong 1 ngày')}
            </h2>
            <p className="text-sm text-muted-foreground">
              {L(
                'All 189 Grammar · 166 Kanji · Full N4 Vocab & Exam Survival Kit',
                '189 ngữ pháp · 166 Kanji · toàn bộ từ vựng N4 & cẩm nang cấp tốc',
              )}
            </p>
          </Link>
        </EntityPreview>
        <EntityPreview
          target={{
            kind: 'section',
            title: L('Critical Revision · December 2026', 'Ôn trọng tâm · Tháng 12/2026'),
            badge: L('High-Yield', 'Trọng tâm'),
            summary: L(
              'Prioritized JLPT N4 exam traps, rotation radar, blind spots, and sprint days.',
              'Tổng hợp bẫy thi JLPT N4 trọng tâm, điểm mù, cặp dễ nhầm và chặng nước rút.',
            ),
            highlights: [
              L(
                'Tier S/A grammar, showdowns, ★ order & cloze slots',
                'Ngữ pháp hạng S/A, cặp dễ nhầm, ★ & điền đoạn',
              ),
              L(
                'Tested M1/M2 kanji, N4 anchors & look-alikes',
                'Kanji đã ra M1/M2, chữ trụ cột N4 & chữ gần giống',
              ),
              L(
                'M5 usage traps, M4 paraphrases & core adverbs',
                'Bẫy cách dùng M5, đồng nghĩa M4 & trạng từ cốt lõi',
              ),
              L(
                'Sprint schedule & known/review mastery tracking',
                'Lịch nước rút & theo dõi trạng thái đã chắc / cần ôn',
              ),
            ],
          }}
        >
          <Link
            preload={false}
            to="/exams/critical"
            search={{ tab: 'overview', sub: '' }}
            className="fx rounded-lg border p-3"
          >
            <h2 className="font-medium">
              {L('Critical Revision · December 2026', 'Ôn trọng tâm · Tháng 12/2026')}
            </h2>
            <p className="text-sm text-muted-foreground">
              {L(
                'Grammar, Kanji, Vocabulary & Sprint Days',
                'Ngữ pháp, Kanji, Từ vựng & chặng nước rút',
              )}
            </p>
          </Link>
        </EntityPreview>
        <EntityPreview
          target={{
            kind: 'section',
            title: L('Study Plan', 'Lộ trình học'),
            badge: L('Roadmap', 'Lộ trình'),
            summary: L(
              'Day-by-day JLPT N4 preparation schedule, section pacing, and weakness radar.',
              'Lịch ôn JLPT N4 theo ngày, phân bổ thời gian từng phần và radar điểm yếu.',
            ),
            highlights: [
              L(
                'JLPT N4 scoring thresholds (120 Language/Reading + 60 Listening)',
                'Ngưỡng điểm đỗ JLPT N4 (120 Kiến thức/Đọc + 60 Nghe)',
              ),
              L(
                'Recommended minutes & pacing advice per section',
                'Thời lượng khuyến nghị và chiến thuật phân bổ giờ làm bài',
              ),
              L(
                'Daily task checklists with direct practice links',
                'Danh sách nhiệm vụ theo ngày kèm liên kết luyện tập',
              ),
              L(
                'Weakness radar aggregated from your mock attempts',
                'Radar điểm yếu tổng hợp từ lịch sử làm đề của bạn',
              ),
            ],
          }}
        >
          <Link
            preload={false}
            to="/exams/plan"
            className="fx rounded-lg border p-3"
          >
            <h2 className="font-medium">{L('Study Plan', 'Lộ trình học')}</h2>
            <p className="text-sm text-muted-foreground">
              {L(
                'Roadmap, Pacing & Weakness Radar',
                'Lộ trình, phân bổ thời gian & điểm yếu',
              )}
            </p>
          </Link>
        </EntityPreview>
        <EntityPreview
          target={{
            kind: 'section',
            title: L('07/2026 Audit', 'Rà soát 07/2026'),
            badge: L('Audit', 'Rà soát'),
            summary: L(
              'Post-exam recall checklist covering tested vocabulary, grammar, reading, and listening takeaways.',
              'Danh sách rà soát các điểm từ vựng, ngữ pháp, đọc hiểu và nghe hiểu đã xuất hiện.',
            ),
            highlights: [
              L(
                'Section-by-section recall prompts & exam takeaways',
                'Gợi ý tự nhớ lại và bài học rút ra theo từng phần thi',
              ),
              L(
                'Trap callouts & direct links to course grammar points',
                'Cảnh báo bẫy đề và liên kết thẳng tới ngữ pháp giáo trình',
              ),
              L(
                'Filterable across Vocabulary, Grammar, Reading & Listening',
                'Lọc nhanh theo Từ vựng, Ngữ pháp, Đọc hiểu & Nghe hiểu',
              ),
            ],
          }}
        >
          <Link
            preload={false}
            to="/exams/audit"
            search={{ section: 'vocab' }}
            className="fx rounded-lg border p-3"
          >
            <h2 className="font-medium">{L('07/2026 Audit', 'Rà soát 07/2026')}</h2>
            <p className="text-sm text-muted-foreground">
              {L(
                'Recall Checklist & Exam Takeaways',
                'Danh sách kiểm tra & điểm cần nhớ',
              )}
            </p>
          </Link>
        </EntityPreview>
        <EntityPreview
          target={{
            kind: 'section',
            title: L('Mistake Notebook', 'Sổ lỗi sai'),
            badge: L('Spaced Review', 'Ôn cách quãng'),
            summary: L(
              'Automatically collects missed exam questions for targeted spaced retries.',
              'Tự động lưu các câu làm sai từ đề thi để luyện lại theo chu kỳ cách quãng.',
            ),
            highlights: [
              L(
                `${mistakeCount} saved questions ready to review`,
                `${mistakeCount} câu đã lưu sẵn sàng ôn lại`,
              ),
              L(
                'Filter mistakes by Vocabulary, Grammar, Reading & Listening',
                'Lọc lỗi sai theo Từ vựng, Ngữ pháp, Đọc hiểu & Nghe hiểu',
              ),
              L(
                'Full explanations, choice notes & trap breakdowns',
                'Giải thích chi tiết, phân tích từng đáp án và bẫy đề',
              ),
            ],
          }}
        >
          <Link
            preload={false}
            to="/exams/mistakes"
            search={{ section: '' }}
            className="fx rounded-lg border p-3"
          >
            <h2 className="font-medium">
              {L('Mistake Notebook', 'Sổ lỗi sai')} · {mistakeCount}
            </h2>
            <p className="text-sm text-muted-foreground">
              {L(
                'Saved Questions & Spaced Retries',
                'Câu đã lưu & ôn lại cách quãng',
              )}
            </p>
          </Link>
        </EntityPreview>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {manifest.map((paper) => {
          const paperBadge =
            paper.kind === 'official_past'
              ? L('Official Past Paper', 'Đề thi thật các năm')
              : L('VDJ Mock', 'Đề thi thử VDJ')
          const sectionList = paper.sections.map((s) => t(SECTION_LABELS[s])).join(' · ')
          return (
            <article
              key={paper.id}
              className="min-w-0 space-y-3 rounded-lg border p-4"
            >
              <Badge variant="outline">{paperBadge}</Badge>
              <h2 className="text-lg font-semibold">{t(paper.title)}</h2>
              <p className="text-sm text-muted-foreground">{t(paper.subtitle)}</p>
              <p className="text-xs text-muted-foreground">
                {L(`${paper.totalQuestions} Questions`, `${paper.totalQuestions} câu`)} · ~
                {L(`${paper.recommendedMinutes}m`, `${paper.recommendedMinutes} phút`)}
              </p>
              <div className="flex flex-wrap gap-2">
                {paper.sections.map((section) => {
                  const score = attempts[attemptKey(paper.id, section)]?.lastScore
                  const sectionLabel = t(SECTION_LABELS[section])
                  const pct =
                    score && score.total > 0
                      ? Math.round((score.correct / score.total) * 100)
                      : null
                  return (
                    <EntityPreview
                      key={section}
                      target={{
                        kind: 'section',
                        title: `${t(paper.title)} · ${sectionLabel}`,
                        badge: paperBadge,
                        summary: t(paper.subtitle),
                        highlights: [
                          L(
                            `Full paper: ${paper.totalQuestions} questions · ~${paper.recommendedMinutes} min`,
                            `Toàn đề: ${paper.totalQuestions} câu · ~${paper.recommendedMinutes} phút`,
                          ),
                          L(`Sections: ${sectionList}`, `Các phần thi: ${sectionList}`),
                          SECTION_STRUCTURE[section],
                          score
                            ? L(
                                `Last score: ${score.correct}/${score.total}${pct !== null ? ` (${pct}%)` : ''}`,
                                `Điểm gần nhất: ${score.correct}/${score.total}${pct !== null ? ` (${pct}%)` : ''}`,
                              )
                            : L(
                                'Not attempted yet · Timed & drill modes available',
                                'Chưa làm · Có chế độ bấm giờ và luyện từng câu',
                              ),
                        ],
                        hint: L(
                          `Click to open ${sectionLabel}`,
                          `Nhấn để làm phần ${sectionLabel}`,
                        ),
                      }}
                    >
                      <Link
                        preload={false}
                        to="/exams/$paperId"
                        params={{ paperId: paper.id }}
                        search={{ section, drill: false }}
                        className={buttonVariants({
                          variant: 'outline',
                          size: 'sm',
                          className: 'h-auto whitespace-normal py-2',
                        })}
                      >
                        {sectionLabel}
                        {score ? ` · ${score.correct}/${score.total}` : ''}
                      </Link>
                    </EntityPreview>
                  )
                })}
              </div>
            </article>
          )
        })}
      </div>
    </ExamShell>
  )
}
