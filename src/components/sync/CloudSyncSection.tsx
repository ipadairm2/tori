/**
 * Settings → "Cloud sync": the primary surface for the Google Drive link
 * (decision 70). The section renders only when an OAuth client id is
 * configured, and the sync engine (plus Google's script) loads on demand
 * inside the click handlers — visiting Settings alone fetches nothing.
 */
import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Cloud, RefreshCw, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { FILE_NAME, FOLDER_NAME } from '@/lib/sync/constants'
import { L } from '@/lib/lang'
import { loadSyncMeta } from '@/lib/sync/meta'
import { syncConfigured } from '@/lib/sync/gis-loader'
import { useSyncStatus } from '@/lib/sync/status-store'
import type { RemoteSummary, SyncEngine } from '@/lib/sync/engine'

const engine = () => import('@/lib/sync/engine').then((m) => m.getEngine())

export function CloudSyncSection() {
  const status = useSyncStatus()
  const [connectOpen, setConnectOpen] = useState(false)
  const [decision, setDecision] = useState<RemoteSummary | null>(null)
  const [resetConfirm, setResetConfirm] = useState(false)
  const [resetChecked, setResetChecked] = useState(false)
  const [note, setNote] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)

  if (!syncConfigured()) return null

  const linked = loadSyncMeta() !== null
  const busy = status.phase === 'connecting' || status.phase === 'syncing'

  const run = async (fn: (e: SyncEngine) => Promise<void>) => {
    setNote(null)
    try {
      await fn(await engine())
    } catch (err) {
      setNote({
        kind: 'error',
        text: err instanceof Error ? err.message : L('Something went wrong.', 'Đã xảy ra lỗi.'),
      })
    }
  }

  const startConnect = () =>
    run(async (e) => {
      setConnectOpen(false)
      const result = await e.connect()
      if (result.outcome === 'decision') setDecision(result.remote)
      else
        setNote({
          kind: 'ok',
          text: L(
            'Connected — your progress is synced to Drive.',
            'Đã kết nối, tiến độ của bạn được đồng bộ lên Drive.',
          ),
        })
    })

  const openDecision = () =>
    run(async (e) => {
      setDecision(await e.remoteSummary())
    })

  const useDrive = () =>
    run(async (e) => {
      setDecision(null)
      await e.decideUse()
      setNote({
        kind: 'ok',
        text: L(
          'Drive progress merged into this browser.',
          'Đã gộp tiến độ từ Drive vào trình duyệt này.',
        ),
      })
    })

  const confirmReset = () =>
    run(async (e) => {
      setResetConfirm(false)
      setResetChecked(false)
      setDecision(null)
      await e.decideReset()
      setNote({
        kind: 'ok',
        text: L(
          'Started fresh — Drive now holds this browser’s progress.',
          'Đã bắt đầu lại, Drive giờ lưu tiến độ của trình duyệt này.',
        ),
      })
    })

  return (
    <section className="space-y-2">
      <h2 className="text-sm font-medium">{L('Cloud sync', 'Đồng bộ đám mây')}</h2>
      <p className="text-xs text-pretty text-muted-foreground">
        {L(
          <>
            Optionally keep your progress in your own Google Drive and continue on
            any device. Syncs automatically after each quiz.{' '}
            <Link
              to="/cloud-sync"
              className="text-primary underline-offset-2 hover:underline"
            >
              How it works &amp; privacy
            </Link>
          </>,
          <>
            Tùy chọn lưu tiến độ vào Google Drive cá nhân để học tiếp trên mọi
            thiết bị. Tự động đồng bộ sau mỗi lần luyện tập.{' '}
            <Link
              to="/cloud-sync"
              className="text-primary underline-offset-2 hover:underline"
            >
              Cách hoạt động &amp; quyền riêng tư
            </Link>
          </>,
        )}
      </p>

      <StatusLine />
      {linked && (
        <p className="text-xs text-pretty text-muted-foreground">
          {L(
            <>
              Stored in{' '}
              <span className="font-medium text-foreground">
                My Drive › {FOLDER_NAME} › {FILE_NAME}
              </span>{' '}
              — don&apos;t move, rename, or edit that folder or file; tampering
              with it can interfere with the sync.
            </>,
            <>
              Lưu tại{' '}
              <span className="font-medium text-foreground">
                My Drive › {FOLDER_NAME} › {FILE_NAME}
              </span>{' '}
              (không di chuyển, đổi tên hoặc sửa thư mục hay tệp này để tránh lỗi
              đồng bộ).
            </>,
          )}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2 pt-1">
        {!linked && (
          <Button variant="outline" onClick={() => setConnectOpen(true)}>
            <Cloud /> {L('Connect Google Drive', 'Kết nối Google Drive')}
          </Button>
        )}
        {linked && status.phase === 'pending-decision' && (
          <Button onClick={openDecision} disabled={busy}>
            {L('Review Drive Progress…', 'Xem tiến độ trên Drive…')}
          </Button>
        )}
        {linked && status.phase === 'needs-reauth' && (
          <Button onClick={() => run((e) => e.manualSync())}>
            {L('Sign in to Google', 'Đăng nhập Google')}
          </Button>
        )}
        {linked && status.phase === 'error' && status.kind === 'remote-invalid' && (
          <Button variant="outline" onClick={() => run((e) => e.overwriteRemote())}>
            {L('Overwrite Drive Copy', 'Ghi đè bản trên Drive')}
          </Button>
        )}
        {linked && status.phase !== 'pending-decision' && (
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => run((e) => e.manualSync())}
          >
            <RefreshCw className={busy ? 'motion-safe:animate-spin' : undefined} />{' '}
            {L('Sync Now', 'Đồng bộ ngay')}
          </Button>
        )}
        {linked && (
          <Button
            variant="ghost"
            disabled={busy}
            onClick={() =>
              run(async (e) => {
                await e.disconnect()
                setNote({
                  kind: 'ok',
                  text: L(
                    'Disconnected. Your progress stays in this browser and in Drive.',
                    'Đã ngắt kết nối. Tiến độ vẫn được giữ trong trình duyệt này và trên Drive.',
                  ),
                })
              })
            }
          >
            {L('Disconnect', 'Ngắt kết nối')}
          </Button>
        )}
      </div>

      {note && (
        <p className={note.kind === 'ok' ? 'text-xs text-success' : 'text-xs text-destructive'}>
          {note.text}
        </p>
      )}

      {/* consent — the one feature where data leaves the browser, so the
          dialog says exactly where it goes and what the app can touch */}
      <Dialog open={connectOpen} onOpenChange={setConnectOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-full bg-primary/10">
                <Cloud className="size-4 text-primary" />
              </span>
              {L('Sync Progress with Google Drive?', 'Đồng bộ tiến độ với Google Drive?')}
            </DialogTitle>
            <DialogDescription>
              {L(
                'Continue your streak and stats on any device by keeping them in your own Google Drive.',
                'Giữ chuỗi ngày và thống kê trên Google Drive cá nhân để tiếp tục trên mọi thiết bị.',
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm">
            <p>
              {L(
                <>
                  A small progress file (a few KB) is saved to a{' '}
                  <span className="font-medium">“Tori” folder</span> in your
                  Drive and updated after each quiz session.
                </>,
                <>
                  Một tệp tiến độ nhỏ (vài KB) được lưu vào{' '}
                  <span className="font-medium">thư mục “Tori”</span> trên Drive
                  của bạn và cập nhật sau mỗi phiên luyện tập.
                </>,
              )}
            </p>
            <p className="text-muted-foreground">
              {L(
                'The app can only access files it created itself — never the rest of your Drive.',
                'Ứng dụng chỉ truy cập được các tệp do chính nó tạo ra, không thể xem phần còn lại của Drive.',
              )}
            </p>
          </div>
          <p className="flex items-start gap-2 text-xs text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-success" />
            {L(
              'Sign-in happens directly between your browser and Google. nihongo mono has no server and never sees your data or your account.',
              'Việc đăng nhập diễn ra trực tiếp giữa trình duyệt và Google. nihongo mono không có máy chủ và không bao giờ thấy dữ liệu hay tài khoản của bạn.',
            )}
          </p>
          <p className="text-xs text-muted-foreground">
            {L(
              <>
                By continuing you agree to the terms on the{' '}
                <a
                  href="/cloud-sync"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary underline-offset-2 hover:underline"
                >
                  Cloud Sync — How It Works &amp; Privacy
                </a>{' '}
                page (opens in a new tab).
              </>,
              <>
                Khi tiếp tục, bạn đồng ý với điều khoản tại trang{' '}
                <a
                  href="/cloud-sync"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary underline-offset-2 hover:underline"
                >
                  Đồng bộ đám mây: Cách hoạt động &amp; Quyền riêng tư
                </a>{' '}
                (mở trong tab mới).
              </>,
            )}
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConnectOpen(false)}>
              {L('Cancel', 'Hủy')}
            </Button>
            <Button onClick={startConnect}>
              <Cloud /> {L('Sign in with Google', 'Đăng nhập bằng Google')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* second browser: progress already in Drive — Use or Start Fresh.
          Closing without choosing keeps sync OFF until a choice is made. */}
      <Dialog open={decision !== null} onOpenChange={(o) => !o && setDecision(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{L('Progress Found in Drive', 'Đã có tiến độ trên Drive')}</DialogTitle>
            <DialogDescription>
              {L(
                <>
                  Your Google Drive already holds Tori progress:{' '}
                  <span className="font-medium text-foreground">
                    {decision?.verbs ?? 0} practiced words
                  </span>{' '}
                  across{' '}
                  <span className="font-medium text-foreground">
                    {decision?.sessions ?? 0} sessions
                  </span>
                  . Choose how this browser should continue — nothing syncs until
                  you decide.
                </>,
                <>
                  Google Drive của bạn đã có tiến độ Tori:{' '}
                  <span className="font-medium text-foreground">
                    {decision?.verbs ?? 0} từ đã luyện
                  </span>{' '}
                  qua{' '}
                  <span className="font-medium text-foreground">
                    {decision?.sessions ?? 0} phiên
                  </span>
                  . Hãy chọn cách tiếp tục cho trình duyệt này, dữ liệu sẽ chưa
                  đồng bộ cho tới khi bạn chọn.
                </>,
              )}
            </DialogDescription>
          </DialogHeader>
          <p className="text-xs text-pretty text-muted-foreground">
            {L(
              '“Use Drive progress” adds those stats to this browser’s — nothing is lost. “Start fresh” replaces the Drive copy with this browser’s current progress instead.',
              '“Dùng tiến độ Drive” sẽ gộp dữ liệu đó vào trình duyệt này mà không mất gì. “Bắt đầu lại” sẽ thay bản trên Drive bằng tiến độ hiện tại của trình duyệt này.',
            )}
          </p>
          <DialogFooter>
            <Button
              variant="outline"
              className="text-destructive"
              onClick={() => setResetConfirm(true)}
            >
              {L('Start Fresh…', 'Bắt đầu lại…')}
            </Button>
            <Button onClick={useDrive}>{L('Use Drive Progress', 'Dùng tiến độ Drive')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* misclick-proof reset: the destructive action stays disabled until
          the consequence is explicitly acknowledged */}
      <Dialog
        open={resetConfirm}
        onOpenChange={(o) => {
          setResetConfirm(o)
          if (!o) setResetChecked(false)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{L('Replace Drive Progress?', 'Thay thế tiến độ trên Drive?')}</DialogTitle>
            <DialogDescription>
              {L(
                'The progress stored in Google Drive will be permanently replaced with this browser’s current progress. The Drive copy cannot be recovered afterwards.',
                'Tiến độ lưu trên Google Drive sẽ bị thay thế vĩnh viễn bằng tiến độ hiện tại của trình duyệt này và không thể khôi phục lại.',
              )}
            </DialogDescription>
          </DialogHeader>
          <label className="flex cursor-pointer items-start gap-2 text-sm">
            <Checkbox
              checked={resetChecked}
              onCheckedChange={(v) => setResetChecked(v === true)}
              className="mt-0.5"
            />
            {L(
              'I understand the progress in Google Drive will be permanently replaced',
              'Tôi hiểu tiến độ trên Google Drive sẽ bị thay thế vĩnh viễn',
            )}
          </label>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setResetConfirm(false)
                setResetChecked(false)
              }}
            >
              {L('Cancel', 'Hủy')}
            </Button>
            <Button variant="destructive" disabled={!resetChecked} onClick={confirmReset}>
              {L('Replace Drive Copy', 'Thay bản trên Drive')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}

/** The always-current one-line answer to "is my progress safe in Drive?" */
function StatusLine() {
  const status = useSyncStatus()
  const line = (text: string, tone: 'muted' | 'destructive' = 'muted') => (
    <p className={tone === 'muted' ? 'text-xs text-muted-foreground' : 'text-xs text-destructive'}>
      {text}
    </p>
  )
  switch (status.phase) {
    case 'disconnected':
      return line(L('Not connected.', 'Chưa kết nối.'))
    case 'connecting':
      return line(L('Connecting to Google…', 'Đang kết nối Google…'))
    case 'syncing':
      return line(L('Syncing…', 'Đang đồng bộ…'))
    case 'synced':
      return line(
        status.lastSyncedAt
          ? L(
              `Synced — last sync ${new Date(status.lastSyncedAt).toLocaleString()}`,
              `Đã đồng bộ, lần cuối ${new Date(status.lastSyncedAt).toLocaleString()}`,
            )
          : L('Synced.', 'Đã đồng bộ.'),
      )
    case 'pending-decision':
      return line(
        L(
          'Connected, but not syncing yet — review the progress found in Drive first.',
          'Đã kết nối nhưng chưa đồng bộ, hãy xem tiến độ trên Drive trước.',
        ),
      )
    case 'needs-reauth':
      return line(
        L(
          'Sign in to Google to resume sync. Your progress is safe in this browser.',
          'Đăng nhập Google để tiếp tục đồng bộ. Tiến độ vẫn an toàn trong trình duyệt này.',
        ),
      )
    case 'error':
      switch (status.kind) {
        case 'rate-limit':
          return line(
            L(
              'Sync pending — Google is rate-limiting requests; it will retry.',
              'Đang chờ đồng bộ, Google tạm giới hạn yêu cầu và sẽ tự thử lại.',
            ),
          )
        case 'storage-quota':
          return line(
            L(
              'Google Drive is out of storage — free some space to resume sync.',
              'Google Drive đã hết dung lượng, hãy giải phóng bớt để tiếp tục đồng bộ.',
            ),
            'destructive',
          )
        case 'offline':
          return line(
            L(
              'Offline — sync resumes when the connection returns.',
              'Đang ngoại tuyến, sẽ đồng bộ lại khi có mạng.',
            ),
          )
        case 'remote-invalid':
          return line(
            L(
              'The Drive copy is unreadable — overwrite it with this browser’s progress to resume.',
              'Bản sao trên Drive bị lỗi, hãy ghi đè bằng tiến độ của trình duyệt này để tiếp tục.',
            ),
            'destructive',
          )
        default:
          return line(
            L(
              'Sync failed — it will retry after the next quiz, or use Sync Now.',
              'Đồng bộ thất bại, sẽ thử lại sau bài luyện tập tới hoặc nhấn Đồng bộ ngay.',
            ),
            'destructive',
          )
      }
  }
}
