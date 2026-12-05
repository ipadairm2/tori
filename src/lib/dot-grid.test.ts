import { describe, expect, it } from 'vitest'
import {
  CURSOR_MAX_PUSH,
  CURSOR_RADIUS,
  GRID_STEP,
  dotReaction,
  easeOutCubic,
  scrollGridOffset,
  shouldEnableDotGrid,
  waveOffset,
} from './dot-grid'

describe('GRID_STEP', () => {
  it('matches the 20px body background grid pitch', () => {
    expect(GRID_STEP).toBe(20)
  })
})

describe('dotReaction', () => {
  it('returns zero displacement and zero proximity at or beyond the radius', () => {
    expect(dotReaction(CURSOR_RADIUS, 0, CURSOR_RADIUS, CURSOR_MAX_PUSH)).toEqual({
      offsetX: 0,
      offsetY: 0,
      proximity: 0,
    })
    expect(dotReaction(CURSOR_RADIUS + 40, 0, CURSOR_RADIUS, CURSOR_MAX_PUSH)).toEqual({
      offsetX: 0,
      offsetY: 0,
      proximity: 0,
    })
    expect(dotReaction(100, 100, CURSOR_RADIUS, CURSOR_MAX_PUSH)).toEqual({
      offsetX: 0,
      offsetY: 0,
      proximity: 0,
    })
    expect(dotReaction(10, 10, 0, CURSOR_MAX_PUSH)).toEqual({
      offsetX: 0,
      offsetY: 0,
      proximity: 0,
    })
  })

  it('has zero displacement and peak proximity at the exact cursor center', () => {
    const res = dotReaction(0, 0, CURSOR_RADIUS, CURSOR_MAX_PUSH)
    expect(res.offsetX).toBe(0)
    expect(res.offsetY).toBe(0)
    expect(res.proximity).toBe(1)
  })

  it('peaks at maxPush at 40% radius and never exceeds maxPush', () => {
    const r = 136
    const maxPush = 4.5
    const atPeak = dotReaction(0.4 * r, 0, r, maxPush)
    expect(atPeak.offsetX).toBeCloseTo(maxPush, 6)
    expect(atPeak.offsetY).toBe(0)

    let maxSeen = 0
    for (let i = 0; i <= 200; i++) {
      const d = (i / 200) * r
      const { offsetX, offsetY, proximity } = dotReaction(d, 0, r, maxPush)
      const mag = Math.hypot(offsetX, offsetY)
      expect(mag).toBeLessThanOrEqual(maxPush + 1e-9)
      expect(proximity).toBeGreaterThanOrEqual(0)
      expect(proximity).toBeLessThanOrEqual(1)
      if (mag > maxSeen) maxSeen = mag
    }
    expect(maxSeen).toBeCloseTo(maxPush, 3)
  })

  it('tapers smoothly to zero near both center and outer boundary', () => {
    const nearCenter = dotReaction(0.5, 0, CURSOR_RADIUS, CURSOR_MAX_PUSH)
    const nearEdge = dotReaction(CURSOR_RADIUS - 0.5, 0, CURSOR_RADIUS, CURSOR_MAX_PUSH)
    expect(Math.hypot(nearCenter.offsetX, nearCenter.offsetY)).toBeLessThan(0.2)
    expect(Math.hypot(nearEdge.offsetX, nearEdge.offsetY)).toBeLessThan(0.05)
    expect(nearEdge.proximity).toBeLessThan(0.01)
  })

  it('is radially symmetric and pushes strictly away from the cursor', () => {
    const a = dotReaction(36, -48, CURSOR_RADIUS, CURSOR_MAX_PUSH)
    const b = dotReaction(-36, 48, CURSOR_RADIUS, CURSOR_MAX_PUSH)
    expect(a.offsetX).toBeCloseTo(-b.offsetX, 10)
    expect(a.offsetY).toBeCloseTo(-b.offsetY, 10)
    expect(a.proximity).toBeCloseTo(b.proximity, 10)

    // Direction matches (dx, dy) = (36, -48) -> positive X, negative Y
    expect(a.offsetX).toBeGreaterThan(0)
    expect(a.offsetY).toBeLessThan(0)
    expect(a.offsetY / a.offsetX).toBeCloseTo(-48 / 36, 10)

    // Diagonal at 40% radius has exact magnitude maxPush
    const diag = (0.4 * CURSOR_RADIUS) / Math.SQRT2
    const c = dotReaction(diag, diag, CURSOR_RADIUS, CURSOR_MAX_PUSH)
    expect(Math.hypot(c.offsetX, c.offsetY)).toBeCloseTo(CURSOR_MAX_PUSH, 6)
    expect(c.offsetX).toBeCloseTo(c.offsetY, 10)
  })

  it('decreases proximity monotonically with distance', () => {
    let prev = 1.01
    for (let d = 0; d <= CURSOR_RADIUS; d += 4) {
      const { proximity } = dotReaction(d, 0, CURSOR_RADIUS, CURSOR_MAX_PUSH)
      expect(proximity).toBeLessThanOrEqual(prev)
      prev = proximity
    }
    expect(prev).toBe(0)
  })
})

describe('waveOffset', () => {
  it('peaks at strength on the wave crest and vanishes at and outside half-width', () => {
    expect(waveOffset(80, 80, 44, 3.5)).toBeCloseTo(3.5, 10)
    expect(waveOffset(80 + 22, 80, 44, 3.5)).toBe(0)
    expect(waveOffset(80 - 22, 80, 44, 3.5)).toBe(0)
    expect(waveOffset(120, 80, 44, 3.5)).toBe(0)
    expect(waveOffset(10, 80, 44, 3.5)).toBe(0)
  })

  it('is symmetric around waveRadius with half-amplitude at quarter-width', () => {
    const left = waveOffset(80 - 11, 80, 44, 4)
    const right = waveOffset(80 + 11, 80, 44, 4)
    expect(left).toBeCloseTo(2, 10)
    expect(right).toBeCloseTo(2, 10)

    const inner = waveOffset(80 - 6, 80, 44, 4)
    const outer = waveOffset(80 + 6, 80, 44, 4)
    expect(inner).toBeCloseTo(outer, 10)
    expect(inner).toBeGreaterThan(2)
    expect(inner).toBeLessThan(4)
  })

  it('returns 0 for degenerate or negative inputs', () => {
    expect(waveOffset(-5, 0, 44, 3)).toBe(0)
    expect(waveOffset(50, 50, 0, 3)).toBe(0)
    expect(waveOffset(50, 50, -10, 3)).toBe(0)
    expect(waveOffset(50, 50, 44, 0)).toBe(0)
    expect(waveOffset(50, 50, 44, -2)).toBe(0)
  })
})

describe('easeOutCubic', () => {
  it('clamps bounds and eases out', () => {
    expect(easeOutCubic(-0.2)).toBe(0)
    expect(easeOutCubic(0)).toBe(0)
    expect(easeOutCubic(0.5)).toBeCloseTo(0.875, 10)
    expect(easeOutCubic(1)).toBe(1)
    expect(easeOutCubic(1.5)).toBe(1)
  })
})

describe('scrollGridOffset', () => {
  it('keeps the 20px tile origin aligned with document scroll', () => {
    expect(scrollGridOffset(0)).toBe(0)
    expect(scrollGridOffset(5)).toBe(-5)
    expect(scrollGridOffset(15)).toBe(-15)
    expect(scrollGridOffset(20)).toBe(0)
    expect(scrollGridOffset(43)).toBe(-3)
    // negative overscroll (rubber-banding) wraps cleanly into (-20, 0]
    expect(scrollGridOffset(-5)).toBe(-15)
  })
})

describe('shouldEnableDotGrid', () => {
  it('enables only when device has fine hover pointer and reduced motion is off', () => {
    expect(shouldEnableDotGrid(true, false)).toBe(true)
    expect(shouldEnableDotGrid(false, false)).toBe(false)
    expect(shouldEnableDotGrid(true, true)).toBe(false)
    expect(shouldEnableDotGrid(false, true)).toBe(false)
  })
})
