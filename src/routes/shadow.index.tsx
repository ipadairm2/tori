import { useEffect, useState, type FormEvent } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { deleteSession, listSessions, pickedFiles, putSession } from '@/lib/shadow/db'
import { readSse } from '@/lib/shadow/sse'
import { mergeVi, parseSubtitles } from '@/lib/shadow/sub-parser'
import type { ShadowPayload, ShadowSession } from '@/lib/shadow/types'
import { youtubeId } from '@/lib/shadow/youtube-id'
import { L } from '@/lib/lang'

export const Route = createFileRoute('/shadow/')({ component: ShadowLibrary })

/** Build-time: unset hides caption fetching; uploads work either way. */
const API = import.meta.env.VITE_SHADOW_API as string | undefined
const TOKEN_KEY = 'nihongo-mono:shadow-token'

async function fetchCaptions(url: string, token: string): Promise<ShadowPayload> {
  const unreachable = L('Caption server not reachable.', 'Không kết nối được máy chủ phụ đề.')
  let res: Response
  try {
    res = await fetch(`${API}/v1/ingest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ url }),
    })
  } catch {
    throw new Error(unreachable)
  }
  if (res.status === 401) throw new Error(L('Wrong server token.', 'Sai mã truy cập máy chủ.'))
  if (res.status === 429) throw new Error(L('The server is busy. Try again.', 'Máy chủ đang bận. Hãy thử lại.'))
  if (!res.ok || !res.body || !res.headers.get('content-type')?.startsWith('text/event-stream')) {
    throw new Error(unreachable)
  }
  for await (const { event, data } of readSse(res.body)) {
    if (event === 'ready') return JSON.parse(data) as ShadowPayload
    if (event === 'error') throw new Error((JSON.parse(data) as { message: string }).message)
  }
  throw new Error(unreachable)
}

const readCues = async (file: File) => parseSubtitles(await file.text())

function ShadowLibrary() {
  const navigate = Route.useNavigate()
  const [sessions, setSessions] = useState<ShadowSession[]>([])
  const [url, setUrl] = useState('')
  const [media, setMedia] = useState<File | null>(null)
  const [ja, setJa] = useState<File | null>(null)
  const [vi, setVi] = useState<File | null>(null)
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY) ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [confirming, setConfirming] = useState<string | null>(null)

  useEffect(() => {
    listSessions().then(setSessions, () =>
      setError(L('This browser blocked local storage.', 'Trình duyệt đã chặn bộ nhớ cục bộ.')),
    )
  }, [])

  async function add(e: FormEvent) {
    e.preventDefault()
    setError('')
    const videoId = media ? undefined : (youtubeId(url) ?? undefined)
    if (!media && !videoId) {
      setError(L('Enter a YouTube link or choose a media file.', 'Hãy nhập link YouTube hoặc chọn tệp.'))
      return
    }
    if (!ja && (media || !API)) {
      setError(L('Choose a Japanese subtitle file.', 'Hãy chọn tệp phụ đề tiếng Nhật.'))
      return
    }
    setBusy(true)
    try {
      let session: Pick<ShadowSession, 'title' | 'origin' | 'cues'>
      if (ja) {
        session = { title: media?.name ?? ja.name, origin: 'upload', cues: await readCues(ja) }
      } else {
        localStorage.setItem(TOKEN_KEY, token)
        const payload = await fetchCaptions(url, token)
        session = { title: payload.title, origin: payload.origin, cues: payload.cues }
      }
      if (session.cues.length === 0) throw new Error(L('No subtitle lines found.', 'Không tìm thấy dòng phụ đề nào.'))
      if (vi) session.cues = mergeVi(session.cues, await readCues(vi))
      const id = videoId ?? `local-${media!.size}-${media!.name}`
      if (media) pickedFiles.set(id, media)
      await putSession({ ...session, id, videoId, fileName: media?.name, offsetMs: 0, updatedAt: Date.now() })
      // ask the browser not to evict the library under storage pressure
      void navigator.storage?.persist?.()
      await navigate({ to: '/shadow/$sessionId', params: { sessionId: id } })
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
      setBusy(false)
    }
  }

  const fileField = (label: string, accept: string, onFile: (f: File | null) => void) => (
    <label className="block space-y-1 text-sm">
      <span>{label}</span>
      <Input type="file" accept={accept} onChange={(e) => onFile(e.target.files?.[0] ?? null)} />
    </label>
  )

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">
          {L('Shadowing', 'Luyện nói đuổi')}{' '}
          <span lang="ja" className="text-base font-normal text-muted-foreground">シャドーイング</span>
        </h1>
        <p className="text-sm text-muted-foreground">
          {L(
            'Watch or listen line by line, repeat, and tap any word. Your library stays on this device.',
            'Xem hoặc nghe từng câu, nhắc lại và bấm vào từ bất kỳ. Thư viện chỉ lưu trên thiết bị này.',
          )}
        </p>
      </div>

      <form onSubmit={add} className="grid gap-3 border p-4 sm:grid-cols-2">
        <label className="block space-y-1 text-sm sm:col-span-2">
          <span>{L('YouTube Link', 'Link YouTube')}</span>
          <Input value={url} onChange={(e) => setUrl(e.target.value)} disabled={!!media} placeholder="https://youtu.be/…" />
        </label>
        {fileField(L('Or A Video / Audio File', 'Hoặc tệp video / âm thanh'), 'video/*,audio/*,.mkv', setMedia)}
        {fileField(
          API && !media
            ? L('Japanese Subtitles (Optional)', 'Phụ đề tiếng Nhật (không bắt buộc)')
            : L('Japanese Subtitles (.srt / .vtt)', 'Phụ đề tiếng Nhật (.srt / .vtt)'),
          '.srt,.vtt',
          setJa,
        )}
        {fileField(L('Vietnamese Subtitles (Optional)', 'Phụ đề tiếng Việt (không bắt buộc)'), '.srt,.vtt', setVi)}
        {API && !media && !ja && (
          <label className="block space-y-1 text-sm">
            <span>{L('Server Token (Asked Once)', 'Mã truy cập máy chủ (nhập một lần)')}</span>
            <Input type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value.trim())} />
          </label>
        )}
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <Button type="submit" disabled={busy}>
            {busy ? L('Loading…', 'Đang tải…') : L('Add And Open', 'Thêm và mở')}
          </Button>
          <p role="alert" className="text-sm text-destructive">{error}</p>
          <p className="w-full text-xs text-muted-foreground">
            {L(
              'The first video downloads about 25 MB of word analyzer and dictionaries.',
              'Video đầu tiên sẽ tải khoảng 25 MB bộ phân tích từ và từ điển.',
            )}
          </p>
        </div>
      </form>

      {sessions.length > 0 && (
        <ul className="divide-y border">
          {sessions.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-2 p-3">
              <Link to="/shadow/$sessionId" params={{ sessionId: s.id }} className="min-w-0 flex-1 break-words underline-offset-2 hover:underline">
                {s.title}
              </Link>
              <span className="text-xs text-muted-foreground">
                {s.cues.length} {L('lines', 'câu')}
              </span>
              <Button
                size="sm"
                variant={confirming === s.id ? 'destructive' : 'ghost'}
                onClick={() => {
                  if (confirming !== s.id) return setConfirming(s.id)
                  void deleteSession(s.id).then(() => setSessions((all) => all.filter((x) => x.id !== s.id)))
                }}
                onBlur={() => setConfirming(null)}
              >
                {confirming === s.id ? L('Confirm Delete', 'Xác nhận xóa') : L('Delete', 'Xóa')}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
