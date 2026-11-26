import type { ExamFuriganaMap, ExamPassage } from '@/lib/tori/exam-types'
import { useT } from '@/lib/tori/gloss'
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@/components/ui/table'
import { ExamText } from './ExamText'

export function PassageCard({
  passage: p,
  furiganaMap,
  showFurigana,
  evidence = [],
  allowTranslation = true,
}: {
  passage: ExamPassage
  furiganaMap: ExamFuriganaMap
  showFurigana: boolean
  evidence?: string[]
  allowTranslation?: boolean
}) {
  const t = useT()
  const text = (s: string) => (
    <ExamText text={s} furiganaMap={furiganaMap} showFurigana={showFurigana} />
  )
  const norm = (s: string) => s.replace(/<\/?u>|\s/g, '')
  const hit = (s: string) =>
    evidence.some((q) => norm(q) && norm(s).includes(norm(q)))
  return (
    <article className="min-w-0 space-y-3 rounded-lg border p-4">
      {p.title && <h3 className="font-semibold">{text(p.title)}</h3>}
      {p.author && (
        <p lang="ja" className="text-xs text-muted-foreground">
          {p.author}
        </p>
      )}
      {p.intro && (
        <p className="text-sm text-muted-foreground">{text(p.intro)}</p>
      )}
      {p.paragraphs.map((s, i) => (
        <p
          key={i}
          className={`whitespace-pre-line leading-loose ${hit(s) ? 'border-l-2 border-foreground bg-muted p-2' : ''}`}
        >
          {text(s)}
        </p>
      ))}
      {p.tables?.map((tbl, i) => (
        <div key={i} className="max-w-full overflow-x-auto rounded-md border">
          {tbl.caption && (
            <p className="p-2 text-sm font-medium">{text(tbl.caption)}</p>
          )}
          <Table>
            <TableHeader>
              <TableRow>
                {tbl.headers.map((s, j) => (
                  <TableHead key={j}>{text(s)}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {tbl.rows.map((row, j) => (
                <TableRow
                  key={j}
                  className={hit(row.join('')) ? 'bg-muted' : ''}
                >
                  {row.map((s, k) => (
                    <TableCell
                      key={k}
                      className="whitespace-pre-line align-top"
                    >
                      {text(s)}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ))}
      {evidence.length > 0 && (
        <blockquote className="border-l-2 pl-3 text-sm">
          {evidence.map((s, i) => (
            <p key={i}>{text(s)}</p>
          ))}
        </blockquote>
      )}
      {allowTranslation && (
        <details>
          <summary className="cursor-pointer text-sm text-muted-foreground">
            {t({ en: 'Passage Translation', vi: 'Dịch Đoạn Văn' })}
          </summary>
          <p className="mt-2 whitespace-pre-line text-sm">{t(p.translation)}</p>
        </details>
      )}
    </article>
  )
}
