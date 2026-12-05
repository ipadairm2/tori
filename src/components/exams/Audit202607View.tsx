import type {
  ExamAudit202607,
  ExamFuriganaMap,
  ExamSectionCode,
} from '@/lib/tori/exam-types'
import { L } from '@/lib/lang'
import { useGloss, useT } from '@/lib/tori/gloss'
import { useGrammarIndex } from '@/lib/tori/grammar-index'
import { useExamStore } from '@/lib/exams/store'
import { GrammarRefChip } from '@/components/course/GrammarRef'
import { SegmentedTabs, SegmentedTab } from '@/components/ui/segmented-tabs'
import { Chip } from '@/components/ui/chip'
import { RevisionList } from './critical/RevisionList'
import { ExamText } from './ExamText'

export function Audit202607View({
  audit,
  section,
  onSectionChange,
  furiganaMap,
}: {
  audit: ExamAudit202607
  section: ExamSectionCode
  onSectionChange: (s: ExamSectionCode) => void
  furiganaMap: ExamFuriganaMap
}) {
  const t = useT(),
    gloss = useGloss(),
    { auditStatus, setAuditStatus, showFurigana, setShowFurigana } =
      useExamStore((s) => s)
  const grammarIndex = useGrammarIndex()
  const active =
    audit.sections.find((s) => s.code === section) ?? audit.sections[0]
  const text = (s?: string) =>
    s ? (
      <p>
        <ExamText
          text={s}
          furiganaMap={furiganaMap}
          showFurigana={showFurigana}
        />
      </p>
    ) : null
  return (
    <div className="min-w-0 space-y-4">
      <h2 className="text-xl font-semibold">{t(audit.title)}</h2>
      <p className="text-sm text-muted-foreground">{t(audit.disclaimer)}</p>
      <p className="text-xs text-muted-foreground">
        {audit.examDate} · {L(`${audit.totalItems} Items`, `${audit.totalItems} mục`)}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <SegmentedTabs
          className="flex max-w-full flex-wrap"
          aria-label={L('Audit Sections', 'Các phần rà soát')}
        >
          {audit.sections.map((s) => (
            <SegmentedTab
              key={s.code}
              active={active?.code === s.code}
              onClick={() => onSectionChange(s.code)}
            >
              {t(s.title)} · {s.items.length}
            </SegmentedTab>
          ))}
        </SegmentedTabs>
        <Chip
          active={showFurigana}
          onClick={() => setShowFurigana(!showFurigana)}
        >
          Furigana
        </Chip>
      </div>
      <RevisionList
        key={active?.code}
        items={active?.items ?? []}
        statuses={auditStatus}
        onStatus={setAuditStatus}
        title={(item) => (
          <div className="space-y-1">
            <span className="text-xs text-muted-foreground">
              {L(`M${item.mondaiNumber} · Q${item.number}`, `M${item.mondaiNumber} · Câu ${item.number}`)}
            </span>
            {text(item.targetJa)}
            <p className="text-sm text-muted-foreground">
              {t(item.recallPrompt)}
            </p>
          </div>
        )}
      >
        {(item) => (
          <>
            {text(item.kana)}
            {gloss === 'vi' && item.hanviet && <p>{item.hanviet}</p>}
            <p>{t(item.meaning)}</p>
            {text(item.answerPattern)}
            {text(item.usageExample)}
            <p>{t(item.takeaway)}</p>
            {item.trap && <p className="border-l-2 pl-3">{t(item.trap)}</p>}
            {item.grammarIds?.length ? (
              <div className="space-y-1.5 pt-1">
                <div className="text-xs font-medium text-muted-foreground">
                  {L('Grammar', 'Ngữ pháp')}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {item.grammarIds.map((id) => (
                    <GrammarRefChip key={id} id={id} index={grammarIndex} />
                  ))}
                </div>
              </div>
            ) : null}
          </>
        )}
      </RevisionList>
      <details>
        <summary className="cursor-pointer text-sm">{L('Sources', 'Nguồn tham khảo')}</summary>
        <ul className="mt-2 space-y-2 text-sm">
          {audit.sources.map((source, i) => (
            <li key={i}>
              {/^https?:\/\//.test(source) ? (
                <a
                  href={source}
                  target="_blank"
                  rel="noreferrer"
                  className="break-all underline"
                >
                  {source}
                </a>
              ) : (
                source
              )}
            </li>
          ))}
        </ul>
      </details>
    </div>
  )
}
