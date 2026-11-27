import { setGloss, useGloss } from '@/lib/tori/gloss'
import { useRef, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { OfflineSection } from '@/components/offline/OfflineSection'
import { CloudSyncSection } from '@/components/sync/CloudSyncSection'
import { Button } from '@/components/ui/button'
import { Chip, ChipGroup } from '@/components/ui/chip'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { L } from '@/lib/lang'
import { useProgress } from '@/lib/progress/context'
import { isKotodoriBackup, mergeProgress, parseImported, type ProgressData } from '@/lib/progress/store'
import { downloadProgress, progressFileName, readFileText } from '@/lib/progress/transfer'
import {
  FONT_SIZES,
  getFontPref,
  getFontSizePref,
  getTheme,
  setFontPref,
  setFontSizePref,
  setTheme,
  type FontChoice,
  type FontSize,
  type FontSizeKind,
  type Theme,
} from '@/lib/theme'

export const Route = createFileRoute('/settings')({
  component: SettingsPage,
})

/** Downloads Kotodori's exam store; run in its browser console (each site's storage is private). */
const KOTODORI_SNIPPET =
  "const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([localStorage.getItem('tori-exams')]));a.download='kotodori-exams.json';a.click()"

function SettingsPage() {
  const gloss = useGloss()
  const { progress, replaceProgress, resetProgress } = useProgress()
  const [theme, setThemeState] = useState<Theme>(() => getTheme())
  const fileRef = useRef<HTMLInputElement>(null)
  const [pendingImport, setPendingImport] = useState<ProgressData | null>(null)
  // a Kotodori backup only holds exam progress, so it may be merged but never replace
  const [fromKotodori, setFromKotodori] = useState(false)
  const [confirmExport, setConfirmExport] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)

  const pickTheme = (t: Theme) => {
    setTheme(t)
    setThemeState(t)
  }

  const [fontJa, setFontJa] = useState<FontChoice>(() => getFontPref('ja'))
  const [fontText, setFontText] = useState<FontChoice>(() => getFontPref('text'))
  const pickFont = (kind: 'ja' | 'text', choice: FontChoice) => {
    setFontPref(kind, choice)
    if (kind === 'ja') setFontJa(choice)
    else setFontText(choice)
  }

  const [fontSizes, setFontSizesState] = useState<Record<FontSizeKind, FontSize>>(() => ({
    global: getFontSizePref('global'),
    ja: getFontSizePref('ja'),
    furigana: getFontSizePref('furigana'),
  }))
  const pickFontSize = (kind: FontSizeKind, size: FontSize) => {
    setFontSizePref(kind, size)
    setFontSizesState((s) => ({ ...s, [kind]: size }))
  }
  const sizeGroups: { kind: FontSizeKind; label: string }[] = [
    { kind: 'global', label: L('Global font size', 'Cỡ chữ chung') },
    { kind: 'ja', label: L('Kanji/kana font size', 'Cỡ chữ Kanji/kana') },
    { kind: 'furigana', label: L('Furigana font size', 'Cỡ chữ furigana') },
  ]
  const themeLabels: Record<Theme, string> = {
    system: L('System', 'Hệ thống'),
    light: L('Light', 'Sáng'),
    dark: L('Dark', 'Tối'),
  }

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setMessage(null)
    try {
      const text = await readFileText(file)
      const data = parseImported(text)
      setFromKotodori(isKotodoriBackup(JSON.parse(text)))
      setPendingImport(data)
    } catch (err) {
      setMessage({
        kind: 'error',
        text: err instanceof Error ? err.message : L('Import failed.', 'Nhập dữ liệu thất bại.'),
      })
    }
    if (fileRef.current) fileRef.current.value = ''
  }

  const applyImport = (mode: 'replace' | 'merge') => {
    if (!pendingImport) return
    replaceProgress(
      mode === 'replace' ? pendingImport : mergeProgress(progress, pendingImport),
    )
    setPendingImport(null)
    setMessage({ kind: 'ok', text: L('Progress imported.', 'Đã nhập tiến độ.') })
  }

  return (
    <div className="max-w-xl space-y-8">
      <h1 className="text-2xl font-semibold">{L('Settings', 'Cài đặt')}</h1>

      <section className="space-y-2">
        <h2 className="text-sm font-medium">{L('Theme', 'Giao diện')}</h2>
        <ChipGroup label="">
          {(['system', 'light', 'dark'] as const).map((t) => (
            <Chip key={t} active={theme === t} onClick={() => pickTheme(t)}>
              {themeLabels[t]}
            </Chip>
          ))}
        </ChipGroup>
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-medium">Language / Ngôn ngữ</h2>
        <ChipGroup label="">
          <Chip active={gloss === 'en'} onClick={() => setGloss('en')}>English</Chip>
          <Chip active={gloss === 'vi'} onClick={() => setGloss('vi')}>Tiếng Việt</Chip>
        </ChipGroup>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium">{L('Typography', 'Phông chữ & cỡ chữ')}</h2>
        <div className="space-y-2">
          <ChipGroup label={L('Japanese characters', 'Chữ tiếng Nhật')}>
            {(['serif', 'sans'] as const).map((c) => (
              <Chip key={c} active={fontJa === c} onClick={() => pickFont('ja', c)}>
                {c === 'serif'
                  ? L('Serif (明朝)', 'Có chân (明朝)')
                  : L('Sans-serif (ゴシック)', 'Không chân (ゴシック)')}
              </Chip>
            ))}
          </ChipGroup>
          <ChipGroup label={L('Text content', 'Chữ giao diện')}>
            {(['sans', 'system', 'serif'] as const).map((c) => (
              <Chip key={c} active={fontText === c} onClick={() => pickFont('text', c)}>
                {{
                  sans: L('Mono', 'Đơn cách'),
                  system: L('Sans-serif', 'Không chân'),
                  serif: L('Serif', 'Có chân'),
                }[c]}
              </Chip>
            ))}
          </ChipGroup>
          {sizeGroups.map(({ kind, label }) => (
            <ChipGroup key={kind} label={label}>
              {FONT_SIZES.map(({ value, label: sizeLabel }) => (
                <Chip
                  key={value}
                  active={fontSizes[kind] === value}
                  onClick={() => pickFontSize(kind, value)}
                >
                  {sizeLabel}
                </Chip>
              ))}
            </ChipGroup>
          ))}
        </div>
        <p className="text-lg">
          <span lang="ja">
            <ruby>
              食<rt>た</rt>
            </ruby>
            べる・たべる
          </span>
          <span className="text-muted-foreground">
            {' '}
            — {L('The quick brown fox jumps over the lazy dog', 'Con cáo nâu nhanh nhẹn nhảy qua con chó lười')}
          </span>
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-medium">{L('Progress data', 'Dữ liệu tiến độ')}</h2>
        <p className="text-xs text-muted-foreground">
          {L(
            "Your exam history, mistake notebook, streak, accuracy, and per-word stats are stored in this browser. Export them as a file to move them by hand, or connect Google Drive below to sync across devices.",
            'Lịch sử làm đề, sổ tay lỗi sai, chuỗi ngày, độ chính xác và thống kê từng từ được lưu trong trình duyệt này. Xuất thành tệp để chuyển thủ công hoặc kết nối Google Drive bên dưới để đồng bộ giữa các thiết bị.',
          )}
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          <Button variant="outline" onClick={() => setConfirmExport(true)}>
            {L('Export Progress…', 'Xuất tiến độ…')}
          </Button>
          <Button variant="outline" onClick={() => fileRef.current?.click()}>
            {L('Import Progress…', 'Nhập tiến độ…')}
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => onFile(e.target.files?.[0])}
          />
        </div>
        <details className="text-xs text-muted-foreground">
          <summary>{L('Bring exam history over from Kotodori', 'Chuyển lịch sử làm đề từ Kotodori')}</summary>
          <p className="mt-1">
            {L(
              'Open Kotodori, press F12, paste this in the Console, then import the downloaded file here.',
              'Mở Kotodori, nhấn F12, dán đoạn mã này vào Console rồi nhập tệp tải về vào đây.',
            )}
          </p>
          <code className="mt-1 block border p-2 break-all select-all">{KOTODORI_SNIPPET}</code>
        </details>
        {message && (
          <p
            className={
              message.kind === 'ok' ? 'text-xs text-success' : 'text-xs text-destructive'
            }
          >
            {message.text}
          </p>
        )}
      </section>

      <CloudSyncSection />

      <OfflineSection />

      <section className="space-y-2">
        <h2 className="text-sm font-medium">{L('Danger zone', 'Vùng nguy hiểm')}</h2>
        <Button variant="destructive" onClick={() => setConfirmReset(true)}>
          {L('Reset All Progress', 'Đặt lại toàn bộ tiến độ')}
        </Button>
      </section>

      {/* export: confirm before the file download starts */}
      <Dialog open={confirmExport} onOpenChange={setConfirmExport}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{L('Download Progress File?', 'Tải tệp tiến độ?')}</DialogTitle>
            <DialogDescription>
              {L(
                <>
                  Saves your exams, mistake notebook, streak, accuracy, and per-word stats —{' '}
                  {Object.keys(progress.verbs).length} practiced words across{' '}
                  {progress.sessions.length} sessions — to your device as{' '}
                  <span className="font-medium text-foreground">{progressFileName()}</span>.
                </>,
                <>
                  Lưu bài thi, sổ tay lỗi sai, chuỗi ngày, độ chính xác và thống kê từng từ (
                  {Object.keys(progress.verbs).length} từ đã luyện qua{' '}
                  {progress.sessions.length} phiên) về thiết bị dưới tên{' '}
                  <span className="font-medium text-foreground">{progressFileName()}</span>.
                </>,
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmExport(false)}>
              {L('Cancel', 'Hủy')}
            </Button>
            <Button
              onClick={() => {
                downloadProgress(progress)
                setConfirmExport(false)
                setMessage({ kind: 'ok', text: L('Progress file downloaded.', 'Đã tải tệp tiến độ.') })
              }}
            >
              {L('Download File', 'Tải tệp')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* import: replace or merge */}
      <Dialog open={pendingImport !== null} onOpenChange={(o) => !o && setPendingImport(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{L('Import progress', 'Nhập tiến độ')}</DialogTitle>
            <DialogDescription>
              {fromKotodori
                ? L(
                    <>
                      A Kotodori backup with {Object.keys(pendingImport?.exams.attempts ?? {}).length} exam
                      sections and {Object.keys(pendingImport?.exams.mistakes ?? {}).length} mistake-notebook
                      entries. Merge adds them to your exam progress and changes nothing else.
                    </>,
                    <>
                      Bản sao lưu Kotodori gồm {Object.keys(pendingImport?.exams.attempts ?? {}).length} phần
                      đề thi và {Object.keys(pendingImport?.exams.mistakes ?? {}).length} mục sổ tay lỗi sai.
                      Gộp sẽ thêm vào tiến độ làm đề và giữ nguyên các phần khác.
                    </>,
                  )
                : L(
                    <>
                      The file contains {Object.keys(pendingImport?.verbs ?? {}).length} practiced verbs and{' '}
                      {pendingImport?.sessions.length ?? 0} sessions. Merge adds its counts to this browser&apos;s
                      stats; replace overwrites them.
                    </>,
                    <>
                      Tệp chứa {Object.keys(pendingImport?.verbs ?? {}).length} động từ đã luyện và{' '}
                      {pendingImport?.sessions.length ?? 0} phiên. Gộp sẽ cộng thêm vào thống kê của trình
                      duyệt này; thay thế sẽ ghi đè toàn bộ.
                    </>,
                  )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => applyImport('merge')}>
              {L('Merge', 'Gộp')}
            </Button>
            {!fromKotodori && (
              <Button onClick={() => applyImport('replace')}>{L('Replace', 'Thay thế')}</Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* reset confirm */}
      <Dialog open={confirmReset} onOpenChange={setConfirmReset}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{L('Reset All Progress?', 'Đặt lại toàn bộ tiến độ?')}</DialogTitle>
            <DialogDescription>
              {L(
                'This deletes your exams, mistake notebook, streak, accuracy, and per-word stats from this browser. It cannot be undone — consider exporting first.',
                'Thao tác này xóa bài thi, sổ tay lỗi sai, chuỗi ngày, độ chính xác và thống kê từng từ khỏi trình duyệt này. Không thể hoàn tác, hãy cân nhắc xuất tệp trước.',
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmReset(false)}>
              {L('Cancel', 'Hủy')}
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                resetProgress()
                setConfirmReset(false)
                setMessage({ kind: 'ok', text: L('Progress reset.', 'Đã đặt lại tiến độ.') })
              }}
            >
              {L('Reset', 'Đặt lại')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
