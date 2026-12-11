import { useCallback, useEffect, useRef, useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { Pause, Play, RotateCcw, SkipBack, SkipForward } from 'lucide-react'
import { WordSummaryDialog } from '@/components/parser/WordSummary'
import { Sentence } from '@/components/shadow/Sentence'
import { timestamp, TranscriptRail } from '@/components/shadow/TranscriptRail'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import type { ParsedWord } from '@/lib/data/parse-sentence'
import { translateLines, translateSentence } from '@/lib/data/translate'
import { L, LANG } from '@/lib/lang'
import { ANALYSIS_VERSION, analyzeCues } from '@/lib/shadow/analyze'
import { activeIndex } from '@/lib/shadow/cue-index'
import { getSession, pickedFiles, putSession } from '@/lib/shadow/db'
import { step, type LoopResult, type LoopState } from '@/lib/shadow/loop-machine'
import { html5Media, youtubeMedia, type Media } from '@/lib/shadow/media'
import { missingTranslations, withTranslations } from '@/lib/shadow/sub-parser'
import type { ShadowSession } from '@/lib/shadow/types'

export const Route = createFileRoute('/shadow/$sessionId')({ component: ShadowPage })

const RATES = [0.5, 0.75, 1, 1.25, 1.5]
/** pause / loop this early, so the next line is not heard */
const LEAD_SEC = 0.15

const SHORTCUTS: [string, string][] = [
  ['Space', L('Play / Pause', 'Phát / Dừng')],
  ['A ←  D →', L('Previous / Next Line', 'Câu trước / sau')],
  ['R', L('Replay Line', 'Nghe lại câu')],
  ['S B', L('Loop Line', 'Lặp câu')],
  ['P', L('Pause After Each Line', 'Dừng sau mỗi câu')],
  ['V', L('Blur Translation', 'Làm mờ bản dịch')],
  ['G', L('Furigana', 'Furigana')],
  ['I', L('Go To The Words (Tab, Enter)', 'Đến các từ (Tab, Enter)')],
  ['F', L('Follow Playback', 'Theo dõi phát')],
  [',  .', L('Slower / Faster', 'Chậm / Nhanh hơn')],
  ['[  ]', L('Shift Subtitles 50 ms', 'Dịch phụ đề 50 ms')],
]

function ShadowPage() {
  const { sessionId } = Route.useParams()
  return <Player key={sessionId} id={sessionId} />
}

function Player({ id }: { id: string }) {
  const [session, setSession] = useState<ShadowSession | null | undefined>(undefined)
  const [analyzed, setAnalyzed] = useState('')
  const [file, setFile] = useState<File | undefined>(() => pickedFiles.get(id))
  const [src, setSrc] = useState<string>()
  const [mediaError, setMediaError] = useState(false)
  const [active, setActive] = useState(-1)
  const [playing, setPlaying] = useState(false)
  const [rate, setRate] = useState(1)
  const [looping, setLooping] = useState(false)
  const [shadowPause, setShadowPause] = useState(false)
  const [blur, setBlur] = useState(false)
  const [ruby, setRuby] = useState(true)
  const [underline, setUnderline] = useState(true)
  const [follow, setFollow] = useState(true)
  const [help, setHelp] = useState(false)
  const [word, setWord] = useState<ParsedWord | null>(null)
  const [translation, setTranslation] = useState<{ index: number; text: string } | null>(null)
  const [bulk, setBulk] = useState('')
  const [translatingAll, setTranslatingAll] = useState(false)
  const alive = useRef(true)

  const media = useRef<Media | null>(null)
  const latest = useRef(session)
  latest.current = session
  const loop = useRef<LoopState>({})
  const loopLine = useRef(-1)
  const line = useRef(-1)
  const pausedAt = useRef(0)
  const resumeAfterWord = useRef(false)
  const stage = useRef<HTMLDivElement>(null)

  useEffect(() => {
    getSession(id).then(
      (s) => setSession(s ?? null),
      () => setSession(null),
    )
  }, [id])

  // every change to the session (analysis, offset) is saved
  useEffect(() => {
    if (session) void putSession(session).catch(() => {})
  }, [session])

  useEffect(
    () => () => {
      alive.current = false
    },
    [],
  )

  const cues = session?.cues
  const stale = !!session && (session.analysis?.lang !== LANG || session.analysis.v !== ANALYSIS_VERSION)
  // keyed on staleness, not on the cues array: saving a translation makes a new
  // array, and that must not restart a parse of unchanged text
  useEffect(() => {
    const all = latest.current?.cues
    if (!all || !stale) return
    let alive = true
    setAnalyzed(L('Analyzing…', 'Đang phân tích…'))
    analyzeCues(all, (done, total) => {
      if (alive) setAnalyzed(L(`Analyzing ${done}/${total}`, `Đang phân tích ${done}/${total}`))
    }).then(
      (segments) => {
        if (!alive) return
        setAnalyzed('')
        setSession((s) => s && { ...s, analysis: { lang: LANG, v: ANALYSIS_VERSION, segments } })
      },
      () => {
        if (alive) setAnalyzed(L('Word lookup unavailable offline.', 'Không tra được từ khi ngoại tuyến.'))
      },
    )
    return () => {
      alive = false
    }
  }, [stale])

  useEffect(() => {
    if (!file) return
    const url = URL.createObjectURL(file)
    setSrc(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const attachVideo = useCallback((el: HTMLVideoElement | null) => {
    media.current = el && html5Media(el)
  }, [])
  const attachYouTube = useCallback((el: HTMLIFrameElement | null) => {
    media.current = null
    if (!el) return
    youtubeMedia(el).then(
      (m) => {
        if (el.isConnected) media.current = m
      },
      () => setMediaError(true),
    )
  }, [])

  const offset = () => (latest.current?.offsetMs ?? 0) / 1000

  const apply = (result: LoopResult) => {
    loop.current = result.state
    if (result.action === 'pause') {
      pausedAt.current = performance.now()
      media.current?.pause()
    }
    if (result.action === 'seek') {
      media.current?.seek(Math.max(0, result.to - offset()))
      media.current?.play()
    }
    if (!result.state.loop) setLooping(false)
  }

  // the clock: sample every frame, re-render only when the line or play state changes
  useEffect(() => {
    let frame = 0
    let lastT = 0
    let lastNow = 0
    const tick = () => {
      frame = requestAnimationFrame(tick)
      const m = media.current
      const list = latest.current?.cues
      if (!m || !list) return
      const now = performance.now()
      const t = m.time() + offset()
      const isPlaying = !m.paused()
      setPlaying(isPlaying)
      // resumed from the player's own controls during a shadow pause
      if (loop.current.waiting && isPlaying && now - pausedAt.current > 600) {
        apply(step(loop.current, { t, nowMs: now, resume: 'next' }))
      }
      const jumped = now - lastNow < 500 && Math.abs(t - lastT) > 1 && loop.current.seekUntilMs === undefined
      lastT = t
      lastNow = now
      const index = activeIndex(list, t, line.current)
      // judge the line we were on, so a coarse clock cannot step over its end
      const i = loop.current.loop ? loopLine.current : jumped ? index : line.current
      line.current = index
      setActive(index)
      if (jumped) {
        loop.current = { loop: loop.current.loop, shadowPause: loop.current.shadowPause }
        apply(step(loop.current, { t, nowMs: now, manualSeek: true }))
      } else if (isPlaying) {
        const cue = list[i]
        apply(step(loop.current, { t, nowMs: now, leadSec: LEAD_SEC, line: cue && { start: cue.start, end: cue.end, index: i } }))
      }
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [])

  const seekLine = useCallback((index: number) => {
    const cue = latest.current?.cues[index]
    if (!cue) return
    // a deliberate jump: drop the loop and any pending pause
    loop.current = { shadowPause: loop.current.shadowPause }
    setLooping(false)
    setFollow(true)
    line.current = index
    setActive(index)
    media.current?.seek(Math.max(0, cue.start - offset()))
    media.current?.play()
  }, [])

  const togglePlay = () => {
    const m = media.current
    if (!m) return
    if (loop.current.waiting) {
      apply(step(loop.current, { t: m.time() + offset(), nowMs: performance.now(), resume: 'next' }))
      m.play()
    } else if (m.paused()) m.play()
    else m.pause()
  }

  const toggleLoop = () => {
    const cue = cues?.[line.current]
    if (loop.current.loop || !cue) {
      loop.current = { shadowPause: loop.current.shadowPause }
      setLooping(false)
    } else {
      loopLine.current = line.current
      loop.current = { shadowPause: loop.current.shadowPause, loop: { start: cue.start, end: cue.end } }
      setLooping(true)
    }
  }

  const toggleShadow = () => {
    loop.current = { loop: loop.current.loop, shadowPause: !loop.current.shadowPause }
    setShadowPause(!!loop.current.shadowPause)
  }

  const replay = () => {
    const index = loop.current.loop ? loopLine.current : line.current
    const cue = cues?.[index]
    if (!cue) return
    loop.current = { loop: loop.current.loop, shadowPause: loop.current.shadowPause }
    line.current = index
    media.current?.seek(Math.max(0, cue.start - offset()))
    media.current?.play()
  }

  const stepRate = (by: number) => {
    const next = RATES[Math.min(RATES.length - 1, Math.max(0, RATES.indexOf(rate) + by))]
    setRate(next)
    media.current?.setRate(next)
  }

  const nudge = (ms: number) => setSession((s) => s && { ...s, offsetMs: s.offsetMs + ms })

  const openWord = useCallback((w: ParsedWord) => {
    resumeAfterWord.current = !!media.current && !media.current.paused()
    media.current?.pause()
    setWord(w)
  }, [])

  const closeWord = () => {
    setWord(null)
    if (resumeAfterWord.current) media.current?.play()
  }

  const keys = useRef<(e: KeyboardEvent) => void>(() => {})
  keys.current = (e) => {
    const target = e.target instanceof HTMLElement ? e.target : document.body
    if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('[role="dialog"]')) return
    if (target.matches('input, textarea, select, [contenteditable="true"]')) return
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key
    // a keyboard user's focused control keeps its native Space
    if (key === ' ' && target.matches('button:focus-visible, a:focus-visible')) return
    const actions: Record<string, () => void> = {
      ' ': togglePlay,
      a: () => seekLine(line.current - 1),
      ArrowLeft: () => seekLine(line.current - 1),
      d: () => seekLine(line.current + 1),
      ArrowRight: () => seekLine(line.current + 1),
      r: replay,
      s: toggleLoop,
      b: toggleLoop,
      p: toggleShadow,
      v: () => setBlur((x) => !x),
      g: () => setRuby((x) => !x),
      i: () => stage.current?.querySelector<HTMLElement>('[data-word]')?.focus(),
      f: () => setFollow(true),
      ',': () => stepRate(-1),
      '.': () => stepRate(1),
      '[': () => nudge(-50),
      ']': () => nudge(50),
      '?': () => setHelp(true),
    }
    const run = actions[key]
    if (!run) return
    e.preventDefault()
    run()
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keys.current(e)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  if (session === undefined) return <p className="text-sm text-muted-foreground">{L('Loading…', 'Đang tải…')}</p>
  if (session === null) {
    return (
      <p>
        {L('This session is not in this browser.', 'Phiên này không có trong trình duyệt.')}{' '}
        <Link to="/shadow" className="underline">{L('Back To Library', 'Về thư viện')}</Link>
      </p>
    )
  }

  const segments = session.analysis?.segments
  const cue = session.cues[active]
  const missing = missingTranslations(session.cues, LANG)

  const saveTranslations = (indices: number[], texts: string[]) => {
    if (alive.current) setSession((s) => s && { ...s, cues: withTranslations(s.cues, LANG, indices, texts) })
  }

  const translateAll = () => {
    const total = missing.length
    let done = 0
    setTranslatingAll(true)
    setBulk(L(`Translating 0/${total}`, `Đang dịch 0/${total}`))
    translateLines(
      missing.map((i) => session.cues[i].text),
      (batch, texts) => {
        saveTranslations(batch.map((k) => missing[k]), texts)
        done += batch.length
        if (alive.current) setBulk(L(`Translating ${done}/${total}`, `Đang dịch ${done}/${total}`))
      },
    )
      .then(
        () => alive.current && setBulk(''),
        () => alive.current && setBulk(L('Translation stopped. Try again later.', 'Đã dừng dịch. Thử lại sau.')),
      )
      .finally(() => alive.current && setTranslatingAll(false))
  }
  const toggle = (on: boolean, onClick: () => void, label: string) => (
    <Button size="sm" variant={on ? 'default' : 'outline'} aria-pressed={on} onClick={onClick}>
      {label}
    </Button>
  )

  return (
    <div
      className="space-y-3"
      data-hide-ruby={ruby ? undefined : ''}
      data-hide-underline={underline ? undefined : ''}
      data-blur-vi={blur ? '' : undefined}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="min-w-0 text-lg font-semibold break-words">{session.title}</h1>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span role="status">{analyzed || bulk}</span>
          <Link to="/shadow" className="underline">{L('Library', 'Thư viện')}</Link>
          <Button size="xs" variant="ghost" onClick={() => setHelp(true)}>
            {L('Shortcuts', 'Phím tắt')} (?)
          </Button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
        <div className="min-w-0 space-y-3">
          {session.videoId ? (
            <iframe
              ref={attachYouTube}
              title={session.title}
              className="aspect-video w-full border"
              src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(session.videoId)}?enablejsapi=1&playsinline=1&origin=${encodeURIComponent(location.origin)}`}
              // the site sends no referrer, and YouTube refuses to play an embed without one
              referrerPolicy="strict-origin-when-cross-origin"
              allow="autoplay; encrypted-media; fullscreen"
            />
          ) : src ? (
            <video ref={attachVideo} src={src} controls playsInline className="max-h-[50vh] w-full border bg-black" />
          ) : (
            <label className="block space-y-1 border p-4 text-sm">
              <span>
                {L('Choose the media file again:', 'Chọn lại tệp:')} {session.fileName}
              </span>
              <input type="file" className="block w-full min-w-0" accept="video/*,audio/*,.mkv" onChange={(e) => setFile(e.target.files?.[0])} />
            </label>
          )}
          {mediaError && (
            <p role="alert" className="text-sm text-destructive">
              {L('YouTube did not load. The transcript still works.', 'Không tải được YouTube. Lời thoại vẫn dùng được.')}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-1.5">
            <Button size="icon-sm" variant="outline" aria-label={L('Previous Line', 'Câu trước')} onClick={() => seekLine(line.current - 1)}>
              <SkipBack />
            </Button>
            <Button size="icon-sm" aria-label={playing ? L('Pause', 'Dừng') : L('Play', 'Phát')} onClick={togglePlay}>
              {playing ? <Pause /> : <Play />}
            </Button>
            <Button size="icon-sm" variant="outline" aria-label={L('Next Line', 'Câu sau')} onClick={() => seekLine(line.current + 1)}>
              <SkipForward />
            </Button>
            <Button size="icon-sm" variant="outline" aria-label={L('Replay Line', 'Nghe lại câu')} onClick={replay}>
              <RotateCcw />
            </Button>
            {toggle(looping, toggleLoop, L('Loop Line', 'Lặp câu'))}
            {toggle(shadowPause, toggleShadow, L('Shadow Pause', 'Dừng nhắc lại'))}
            {missing.length > 0 && (
              <Button size="sm" variant="outline" disabled={translatingAll} onClick={translateAll}>
                {L('Translate All', 'Dịch tất cả')}
              </Button>
            )}
            {toggle(blur, () => setBlur((x) => !x), L('Blur Translation', 'Mờ bản dịch'))}
            {toggle(ruby, () => setRuby((x) => !x), 'Furigana')}
            {toggle(underline, () => setUnderline((x) => !x), L('Underlines', 'Gạch chân'))}
            <Button size="sm" variant="outline" onClick={() => stepRate(rate === 1.5 ? -4 : 1)} aria-label={L('Playback Speed', 'Tốc độ phát')}>
              {rate}×
            </Button>
            <span className="flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
              <Button size="icon-xs" variant="ghost" aria-label={L('Subtitles Earlier', 'Phụ đề sớm hơn')} onClick={() => nudge(50)}>
                −
              </Button>
              {session.offsetMs} ms
              <Button size="icon-xs" variant="ghost" aria-label={L('Subtitles Later', 'Phụ đề muộn hơn')} onClick={() => nudge(-50)}>
                +
              </Button>
            </span>
          </div>

          <div ref={stage} className="min-h-32 space-y-2 border p-4 text-center">
            {cue ? (
              <>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {timestamp(cue.start)} · {active + 1}/{session.cues.length}
                </p>
                <p lang="ja" className="text-2xl leading-loose break-words">
                  <Sentence text={cue.text} segments={segments?.[active]} onSelect={openWord} />
                </p>
                {cue[LANG] ? (
                  <p lang={LANG} data-vi className="break-words text-muted-foreground">{cue[LANG]}</p>
                ) : translation?.index === active ? (
                  <p data-vi className="break-words text-muted-foreground">{translation.text}</p>
                ) : (
                  <Button
                    size="xs"
                    variant="ghost"
                    onClick={() => {
                      const index = active
                      setTranslation({ index, text: L('Translating…', 'Đang dịch…') })
                      translateSentence(cue.text).then(
                        (r) => {
                          setTranslation(null)
                          saveTranslations([index], [r.text])
                        },
                        () => setTranslation({ index, text: L('Translation unavailable.', 'Không dịch được.') }),
                      )
                    }}
                  >
                    {L('Translate Line', 'Dịch câu này')}
                  </Button>
                )}
              </>
            ) : (
              <p className="text-sm text-muted-foreground">{L('Press play to begin.', 'Bấm phát để bắt đầu.')}</p>
            )}
          </div>
        </div>

        <TranscriptRail
          cues={session.cues}
          segments={segments}
          active={active}
          follow={follow}
          onFollow={setFollow}
          onSeek={seekLine}
          onSelect={openWord}
        />
      </div>

      <WordSummaryDialog word={word} onClose={closeWord} />
      <Dialog open={help} onOpenChange={setHelp}>
        <DialogContent aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>{L('Keyboard Shortcuts', 'Phím tắt')}</DialogTitle>
          </DialogHeader>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            {SHORTCUTS.map(([key, label]) => (
              <div key={key} className="contents">
                <dt className="font-mono whitespace-pre">{key}</dt>
                <dd>{label}</dd>
              </div>
            ))}
          </dl>
          <p className="text-xs text-muted-foreground">
            {L('Shortcuts pause while the YouTube frame has focus: click outside it.', 'Phím tắt không hoạt động khi đang chọn khung YouTube: hãy bấm ra ngoài.')}
          </p>
        </DialogContent>
      </Dialog>
    </div>
  )
}
