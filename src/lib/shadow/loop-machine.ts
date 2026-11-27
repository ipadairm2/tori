export interface LoopRange {
  start: number
  end: number
}

export interface LoopState {
  loop?: LoopRange
  shadowPause?: boolean
  seekUntilMs?: number
  pausedLine?: number
  waiting?: boolean
}

export interface LoopSample {
  t: number
  nowMs: number
  manualSeek?: boolean
  line?: LoopRange & { index: number }
  leadSec?: number
  resume?: 'next' | 'replay'
}

export type LoopResult = { state: LoopState } & (
  { action?: undefined } | { action: 'seek'; to: number } | { action: 'pause' }
)

export function step(state: LoopState, sample: LoopSample): LoopResult {
  const { t, nowMs, line, manualSeek, resume, leadSec = 0 } = sample
  const next = { ...state }
  const loop = next.loop
  if (manualSeek) {
    delete next.waiting
    delete next.seekUntilMs
    if (loop && (t < loop.start - 0.5 || t > loop.end + 0.5)) delete next.loop
    return { state: next }
  }
  if (loop && next.seekUntilMs !== undefined) {
    if (nowMs < next.seekUntilMs && (t < loop.start - 0.5 || t > loop.end - 0.1)) return { state }
    delete next.seekUntilMs
    return { state: next }
  }
  if (next.waiting) {
    if (!resume) return { state }
    delete next.waiting
    const target = loop ?? line
    if (resume === 'replay' && target) {
      if (loop) next.seekUntilMs = nowMs + 600
      return { state: next, action: 'seek', to: target.start }
    }
    if (resume === 'next') delete next.loop
    return { state: next }
  }
  const end = loop?.end ?? line?.end
  if (line && next.pausedLine !== line.index) delete next.pausedLine
  if (end === undefined || t < end - leadSec) return { state: next }
  if (next.shadowPause && line && next.pausedLine !== line.index) {
    next.pausedLine = line.index
    next.waiting = true
    return { state: next, action: 'pause' }
  }
  if (!loop) return { state: next }
  next.seekUntilMs = nowMs + 600
  return { state: next, action: 'seek', to: loop.start }
}
