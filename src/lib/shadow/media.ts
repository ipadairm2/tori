/** One small control surface over the two players: <video> and the YouTube iframe. */
export interface Media {
  time(): number
  paused(): boolean
  seek(seconds: number): void
  play(): void
  pause(): void
  setRate(rate: number): void
}

export function html5Media(el: HTMLMediaElement): Media {
  return {
    time: () => el.currentTime,
    paused: () => el.paused,
    seek: (s) => {
      el.currentTime = s
    },
    play: () => void el.play().catch(() => {}),
    pause: () => el.pause(),
    setRate: (r) => {
      el.playbackRate = r
    },
  }
}

interface YtPlayer {
  getCurrentTime(): number
  getPlayerState(): number
  seekTo(seconds: number, allowSeekAhead: boolean): void
  playVideo(): void
  pauseVideo(): void
  setPlaybackRate(rate: number): void
}

declare global {
  interface Window {
    YT?: { Player: new (el: HTMLIFrameElement, opts: { events: { onReady: () => void } }) => YtPlayer }
    onYouTubeIframeAPIReady?: () => void
  }
}

let api: Promise<void> | null = null

function loadYouTubeApi(): Promise<void> {
  api ??= new Promise((resolve, reject) => {
    window.onYouTubeIframeAPIReady = () => resolve()
    const script = document.createElement('script')
    script.src = 'https://www.youtube.com/iframe_api'
    script.onerror = () => {
      api = null
      script.remove()
      reject(new Error('YouTube player unavailable'))
    }
    document.head.append(script)
  })
  return api
}

/** Wraps an already-rendered embed iframe (its src needs enablejsapi=1). */
export async function youtubeMedia(iframe: HTMLIFrameElement): Promise<Media> {
  await loadYouTubeApi()
  const player = await new Promise<YtPlayer>((resolve) => {
    const p: YtPlayer = new window.YT!.Player(iframe, { events: { onReady: () => resolve(p) } })
  })
  // shortcut: getCurrentTime() can lag ~250 ms; add dead reckoning if loop ends feel late.
  return {
    time: () => player.getCurrentTime(),
    paused: () => player.getPlayerState() !== 1,
    seek: (s) => player.seekTo(s, true),
    play: () => player.playVideo(),
    pause: () => player.pauseVideo(),
    setRate: (r) => player.setPlaybackRate(r),
  }
}
