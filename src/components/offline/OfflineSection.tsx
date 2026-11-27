/**
 * Settings → "Offline access" (decision 72): the one surface for the
 * opt-in whole-app download. States: unsupported / not downloaded /
 * downloading (byte progress + cancel) / available (button disabled —
 * owner requirement) / update available / cleared-by-browser. The size
 * and the caveats are stated up front — nothing downloads until the
 * click.
 */
import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, HardDriveDownload, WifiOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { L } from '@/lib/lang'
import {
  cacheIntact,
  enableOffline,
  fetchManifest,
  formatMB,
  loadOfflineMeta,
  offlineSupported,
  removeOffline,
  type OfflineManifest,
  type OfflineMeta,
} from '@/lib/offline/offline'

type Check =
  | { phase: 'checking' }
  | { phase: 'ready'; manifest: OfflineManifest }
  | { phase: 'unreachable' } // manifest fetch failed — probably offline

export function OfflineSection() {
  const supported = offlineSupported()
  const [meta, setMeta] = useState<OfflineMeta | null>(() => loadOfflineMeta())
  const [intact, setIntact] = useState<boolean | null>(null)
  const [check, setCheck] = useState<Check>({ phase: 'checking' })
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [note, setNote] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    if (!supported) return
    let live = true
    void cacheIntact().then((v) => live && setIntact(v))
    fetchManifest()
      .then((manifest) => live && setCheck({ phase: 'ready', manifest }))
      .catch(() => live && setCheck({ phase: 'unreachable' }))
    return () => {
      live = false
    }
  }, [supported])

  if (!supported) {
    return (
      <section className="space-y-2">
        <h2 className="text-sm font-medium">{L('Offline access', 'Dùng ngoại tuyến')}</h2>
        <p className="text-xs text-pretty text-muted-foreground">
          {L(
            "This browser can't store the app for offline use (it needs service-worker support and a secure https connection).",
            'Trình duyệt này không lưu được ứng dụng để dùng ngoại tuyến (cần hỗ trợ service worker và kết nối https bảo mật).',
          )}
        </p>
      </section>
    )
  }

  const manifest = check.phase === 'ready' ? check.manifest : null
  const downloading = progress !== null
  // "available" = a completed download whose cache the browser still holds
  const available = meta !== null && intact === true
  const cleared = meta !== null && intact === false
  const stale = available && manifest !== null && manifest.version !== meta.version
  const current = available && manifest !== null && manifest.version === meta.version

  const start = async () => {
    if (!manifest || downloading) return
    setNote(null)
    const controller = new AbortController()
    abortRef.current = controller
    setProgress({ done: 0, total: manifest.totalBytes })
    try {
      const result = await enableOffline(
        manifest,
        (done) => setProgress({ done, total: manifest.totalBytes }),
        controller.signal,
      )
      setMeta(result)
      setIntact(true)
      setNote({
        kind: 'ok',
        text: result.persisted
          ? L(
              'Ready — the whole app now works without a connection.',
              'Đã sẵn sàng, toàn bộ ứng dụng giờ hoạt động không cần mạng.',
            )
          : L(
              'Ready — the whole app now works without a connection. (The browser declined persistent storage, so it may still clear the copy if disk space runs very low.)',
              'Đã sẵn sàng, toàn bộ ứng dụng giờ hoạt động không cần mạng. (Trình duyệt từ chối lưu bền vững nên có thể xóa bản sao nếu bộ nhớ thiết bị quá đầy.)',
            ),
      })
    } catch (err) {
      setMeta(loadOfflineMeta())
      setIntact(await cacheIntact())
      setNote(
        controller.signal.aborted
          ? { kind: 'ok', text: L('Download cancelled.', 'Đã hủy tải xuống.') }
          : {
              kind: 'error',
              text:
                L(
                  'The download didn’t finish — check your connection and try again. ',
                  'Tải xuống chưa hoàn tất, hãy kiểm tra kết nối và thử lại. ',
                ) + (err instanceof Error ? err.message : ''),
            },
      )
    } finally {
      abortRef.current = null
      setProgress(null)
    }
  }

  const remove = async () => {
    setNote(null)
    await removeOffline()
    setMeta(null)
    setIntact(false)
    setNote({ kind: 'ok', text: L('Offline data removed.', 'Đã xóa dữ liệu ngoại tuyến.') })
  }

  return (
    <section className="space-y-2">
      <h2 className="text-sm font-medium">{L('Offline access', 'Dùng ngoại tuyến')}</h2>
      <p className="text-xs text-pretty text-muted-foreground">
        {L(
          'Download the entire app — every page, the full dictionary (including the Beyond tier and proper names), quizzes, grammar, stroke order, Smart Parsing, and image scanning — into this browser. Everything then keeps working with no connection, even after closing the browser.',
          'Tải toàn bộ ứng dụng gồm mọi trang, từ điển đầy đủ (kể cả mức Nâng cao và tên riêng), luyện tập, ngữ pháp, thứ tự nét, phân tích câu thông minh và quét ảnh vào trình duyệt này. Mọi thứ vẫn hoạt động khi mất mạng, kể cả sau khi đóng trình duyệt.',
        )}
      </p>
      <ul className="list-disc space-y-1 pl-4 text-xs text-pretty text-muted-foreground">
        <li>
          {L(
            <>
              One-time download of{' '}
              <span className="font-medium text-foreground">
                {manifest ? `about ${formatMB(manifest.totalBytes)}` : 'about 72 MB'}
              </span>
              , stored by this browser on this device until you remove it or
              clear the site&apos;s data. Private/incognito windows don&apos;t
              keep it.
            </>,
            <>
              Tải một lần khoảng{' '}
              <span className="font-medium text-foreground">
                {manifest ? formatMB(manifest.totalBytes) : '72 MB'}
              </span>
              , lưu trong trình duyệt trên thiết bị này tới khi bạn xóa hoặc
              xóa dữ liệu trang web. Cửa sổ ẩn danh không giữ lại dữ liệu này.
            </>,
          )}
        </li>
        <li>
          {L(
            "Google Drive sync and sentence translation still need a connection — quiz progress made offline is saved in this browser and syncs when you're back online.",
            'Đồng bộ Google Drive và dịch câu vẫn cần mạng. Tiến độ luyện tập khi ngoại tuyến được lưu trong trình duyệt và sẽ đồng bộ khi có mạng lại.',
          )}
        </li>
        <li>
          {L(
            'When the app updates, this page will offer to refresh the copy; until then the downloaded version keeps working.',
            'Khi ứng dụng có bản cập nhật, trang này sẽ gợi ý làm mới bản sao; trước lúc đó bản đã tải vẫn hoạt động bình thường.',
          )}
        </li>
      </ul>

      {cleared && (
        <p className="text-xs text-destructive">
          {L(
            'The browser has cleared the offline data (usually to free disk space) — download it again to restore offline access.',
            'Trình duyệt đã xóa dữ liệu ngoại tuyến (thường để giải phóng dung lượng), hãy tải lại để khôi phục.',
          )}
        </p>
      )}
      {check.phase === 'unreachable' && (
        <p className="text-xs text-muted-foreground">
          {available
            ? L(
                'You appear to be offline — the downloaded copy is in use.',
                'Bạn đang ngoại tuyến, đang dùng bản sao đã tải.',
              )
            : L(
                'Couldn’t reach the server to check the download — try again when online.',
                'Không kết nối được máy chủ để kiểm tra bản tải, hãy thử lại khi có mạng.',
              )}
        </p>
      )}

      {downloading && progress && (
        <div className="space-y-1">
          <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full origin-left rounded-full bg-primary transition-transform duration-100 ease-snap"
              style={{
                transform: `scaleX(${Math.min(1, progress.done / Math.max(1, progress.total))})`,
              }}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            {L(
              <>Downloading… {formatMB(progress.done)} of {formatMB(progress.total)}</>,
              <>Đang tải… {formatMB(progress.done)} / {formatMB(progress.total)}</>,
            )}
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 pt-1">
        {downloading ? (
          <Button variant="outline" onClick={() => abortRef.current?.abort()}>
            {L('Cancel Download', 'Hủy tải')}
          </Button>
        ) : current ? (
          // owner requirement: already available → the button is disabled
          <Button variant="outline" disabled>
            <CheckCircle2 className="text-success" /> {L('Available Offline', 'Đã sẵn sàng ngoại tuyến')}
          </Button>
        ) : (
          <Button variant="outline" disabled={manifest === null} onClick={start}>
            <HardDriveDownload />
            {stale
              ? L('Update Offline Copy', 'Cập nhật bản ngoại tuyến')
              : cleared
                ? L('Download Again', 'Tải lại')
                : L('Download for Offline Use', 'Tải về dùng ngoại tuyến')}
          </Button>
        )}
        {available && !downloading && (
          <Button variant="ghost" onClick={remove}>
            {L('Remove Offline Data', 'Xóa dữ liệu ngoại tuyến')}
          </Button>
        )}
      </div>

      {current && meta && (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <WifiOff className="size-3.5" />
          {L(
            <>
              {formatMB(meta.bytes)} ({meta.files.toLocaleString()} files) downloaded{' '}
              {new Date(meta.completedAt).toLocaleDateString()}
              {meta.persisted ? ' — protected from automatic cleanup' : ''}
            </>,
            <>
              {formatMB(meta.bytes)} ({meta.files.toLocaleString()} tệp) đã tải ngày{' '}
              {new Date(meta.completedAt).toLocaleDateString()}
              {meta.persisted ? ', được bảo vệ khỏi xóa tự động' : ''}
            </>,
          )}
        </p>
      )}
      {stale && (
        <p className="text-xs text-muted-foreground">
          {L(
            'The app has been updated since this copy was downloaded — refresh it to get the latest version offline.',
            'Ứng dụng đã có bản mới từ sau lần tải này, hãy cập nhật để dùng bản mới nhất ngoại tuyến.',
          )}
        </p>
      )}

      {note && (
        <p className={note.kind === 'ok' ? 'text-xs text-success' : 'text-xs text-destructive'}>
          {note.text}
        </p>
      )}
    </section>
  )
}
