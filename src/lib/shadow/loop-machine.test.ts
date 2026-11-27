import { expect, it } from 'vitest'
import { step } from './loop-machine'

const loop = { start: 2, end: 4 }

it('issues one seek until the clock lands or the lock times out', () => {
  const locked = step({ loop }, { t: 4, nowMs: 100 })
  expect(locked).toMatchObject({ action: 'seek', to: 2 })
  expect(step(locked.state, { t: 4, nowMs: 699 }).action).toBeUndefined()
  expect(step(locked.state, { t: 1.49, nowMs: 300 }).state.seekUntilMs).toBe(700)
  expect(step(locked.state, { t: 3.9, nowMs: 300 }).state).toEqual({ loop })
  const expired = step(locked.state, { t: 4, nowMs: 700 })
  expect(expired).toEqual({ state: { loop } })
  expect(step(expired.state, { t: 4, nowMs: 701 }).action).toBe('seek')
})

it('stays armed on an inclusive boundary and disarms after an outside manual seek', () => {
  const { state } = step({ loop }, { t: 4, nowMs: 0 })
  expect(step(state, { t: 4.5, nowMs: 50, manualSeek: true }).state).toEqual({ loop })
  expect(step(state, { t: 4.51, nowMs: 50, manualSeek: true }).state).toEqual({})
})

it('pauses once per line, allowing a replay or continuation', () => {
  const line = { ...loop, index: 0 }
  const paused = step({ shadowPause: true }, { t: 4, nowMs: 0, line })
  expect(paused.action).toBe('pause')
  expect(step(paused.state, { t: 4, nowMs: 10, line }).action).toBeUndefined()
  const replay = step(paused.state, { t: 4, nowMs: 20, line, resume: 'replay' })
  expect(replay).toMatchObject({ action: 'seek', to: 2 })
  expect(step(replay.state, { t: 4, nowMs: 30, line }).action).toBeUndefined()
  expect(step(replay.state, {
    t: 6, nowMs: 40, line: { start: 4, end: 6, index: 1 },
  }).action).toBe('pause')
})
