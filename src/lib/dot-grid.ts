/**
 * Pure math and feature-gating helpers for the interactive monochrome dot-grid
 * background (`InteractiveDotGrid`). Kept side-effect free so the geometry,
 * falloff curves, wave envelopes, and accessibility gates can be unit-tested
 * directly without a DOM or canvas.
 */

/** Grid pitch in CSS pixels — matches `body { background-size: 20px 20px }`. */
export const GRID_STEP = 20

/** Half pitch: dot centers sit at `(10, 10)` inside each 20×20 tile, matching CSS `radial-gradient`. */
export const GRID_HALF_STEP = GRID_STEP / 2

/** Cursor interaction radius in CSS pixels. */
export const CURSOR_RADIUS = 136

/** Peak radial magnetic displacement (px) at ~40% of `CURSOR_RADIUS`. */
export const CURSOR_MAX_PUSH = 4.5

/** Rest and peak dot radii in CSS pixels. */
export const DOT_BASE_RADIUS = 1
export const DOT_MAX_RADIUS = 2.1

/** Click pulse wave parameters. */
export const WAVE_MAX_RADIUS = 180
export const WAVE_DURATION_MS = 360
export const WAVE_WIDTH = 44
export const WAVE_MAX_PUSH = 3.5

/**
 * Peak of `f(t) = t * (1 - t)^1.5`, attained at `t = 1 / (1 + 1.5) = 0.4`.
 * Normalizing by this constant guarantees `Math.hypot(offsetX, offsetY)` peaks
 * at exact `maxPush` at 40% radius while staying C-smooth through `t = 0` and `t = 1`.
 */
const PUSH_PEAK = 0.4 * 0.6 * Math.sqrt(0.6)
const INV_PUSH_PEAK = 1 / PUSH_PEAK

export interface DotReaction {
  /** Horizontal displacement away from cursor (px). */
  offsetX: number
  /** Vertical displacement away from cursor (px). */
  offsetY: number
  /** Smooth proximity factor in `[0, 1]` (1 at cursor center, 0 at/beyond radius). */
  proximity: number
}

/**
 * Compute radial repulsion and proximity falloff for a dot at `(dx, dy)`
 * relative to the cursor (`dx = dotX - cursorX`, `dy = dotY - cursorY`).
 *
 * - Displacement is 0 at the exact cursor center and at/beyond `radius`, peaking
 *   smoothly at `maxPush` around `0.4 * radius`.
 * - Proximity uses a smoothstep dome (`u^2 * (3 - 2u)` with `u = 1 - d / radius`)
 *   so swell and ink brightening ease softly at both center and outer boundary.
 */
export function dotReaction(
  dx: number,
  dy: number,
  radius = CURSOR_RADIUS,
  maxPush = CURSOR_MAX_PUSH,
): DotReaction {
  if (radius <= 0) return { offsetX: 0, offsetY: 0, proximity: 0 }
  const distSq = dx * dx + dy * dy
  const radiusSq = radius * radius
  if (distSq >= radiusSq) return { offsetX: 0, offsetY: 0, proximity: 0 }

  const dist = Math.sqrt(distSq)
  const u = 1 - dist / radius
  const proximity = u * u * (3 - 2 * u)

  if (maxPush === 0 || dist === 0) {
    return { offsetX: 0, offsetY: 0, proximity }
  }

  // push(t) = maxPush * (t * u^1.5) / PUSH_PEAK
  // Since t = dist / radius, (dx / dist) * push(t) = dx * (maxPush * u^1.5 * INV_PUSH_PEAK / radius).
  // Dividing by `radius` instead of `dist` keeps the field smooth across the origin.
  const scale = (maxPush * u * Math.sqrt(u) * INV_PUSH_PEAK) / radius
  return {
    offsetX: dx * scale,
    offsetY: dy * scale,
    proximity,
  }
}

/**
 * Raised-cosine (Hann) radial ring envelope for a click pulse wave.
 *
 * Returns `strength` at `dist === waveRadius`, smoothly tapering to `0` at
 * `|dist - waveRadius| >= waveWidth / 2` with zero slope at both crest and edges.
 */
export function waveOffset(
  dist: number,
  waveRadius: number,
  waveWidth: number,
  strength: number,
): number {
  if (dist < 0 || waveWidth <= 0 || strength <= 0) return 0
  const halfWidth = waveWidth * 0.5
  const delta = Math.abs(dist - waveRadius)
  if (delta >= halfWidth) return 0
  return strength * 0.5 * (1 + Math.cos((Math.PI * delta) / halfWidth))
}

/** Cubic ease-out clamped to `[0, 1]` for expanding click waves. */
export function easeOutCubic(t: number): number {
  if (t <= 0) return 0
  if (t >= 1) return 1
  const inv = 1 - t
  return 1 - inv * inv * inv
}

/**
 * Tile origin in `(-step, 0]` so canvas dots remain locked to document scroll,
 * matching CSS `background-position: 0 0` on `body`.
 */
export function scrollGridOffset(scrollPos: number, step = GRID_STEP): number {
  if (step <= 0) return 0
  const mod = ((scrollPos % step) + step) % step
  return mod === 0 ? 0 : -mod
}

/**
 * Feature gate: run only on desktop fine-pointer devices with hover capability,
 * and never when the user prefers reduced motion.
 */
export function shouldEnableDotGrid(
  matchesFineHover: boolean,
  prefersReducedMotion: boolean,
): boolean {
  return matchesFineHover && !prefersReducedMotion
}
