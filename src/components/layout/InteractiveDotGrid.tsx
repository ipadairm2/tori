import { useEffect, useRef, useState } from 'react'
import {
  CURSOR_MAX_PUSH,
  CURSOR_RADIUS,
  DOT_BASE_RADIUS,
  DOT_MAX_RADIUS,
  GRID_HALF_STEP,
  GRID_STEP,
  WAVE_DURATION_MS,
  WAVE_MAX_PUSH,
  WAVE_MAX_RADIUS,
  WAVE_WIDTH,
  dotReaction,
  easeOutCubic,
  scrollGridOffset,
  shouldEnableDotGrid,
  waveOffset,
} from '@/lib/dot-grid'

const FINE_HOVER_QUERY = '(hover: hover) and (pointer: fine)'
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

const MAX_ACTIVE_WAVES = 6
const IDLE_SETTLE_MS = 60
const POS_EPSILON = 0.15
const PRESENCE_EPSILON = 0.004
const TWO_PI = Math.PI * 2

interface ThemePalette {
  ink: string
  restAlpha: number
  peakAlpha: number
  crosshairAlpha: number
}

interface ClickWave {
  /** Click origin in document coordinates so ripples stay anchored while scrolling. */
  docX: number
  docY: number
  start: number
}

interface ActiveWaveFrame {
  x: number
  y: number
  radius: number
  strength: number
}

interface GridBox {
  c0: number
  c1: number
  r0: number
  r1: number
}

/** Pure monochrome ink matching `--foreground` (`oklch(0.2 0 0)` light / `oklch(0.91 0 0)` dark). */
function readThemePalette(): ThemePalette {
  const dark = document.documentElement.classList.contains('dark')
  return dark
    ? { ink: 'rgb(225, 225, 225)', restAlpha: 0.08, peakAlpha: 0.46, crosshairAlpha: 0.22 }
    : { ink: 'rgb(22, 22, 22)', restAlpha: 0.06, peakAlpha: 0.38, crosshairAlpha: 0.22 }
}

function buildRestPattern(
  ctx: CanvasRenderingContext2D,
  palette: ThemePalette,
  dpr: number,
): CanvasPattern | null {
  const canScalePattern =
    typeof DOMMatrix !== 'undefined' && typeof CanvasPattern !== 'undefined'
  const tileScale = canScalePattern ? dpr : 1
  const tileSize = Math.max(1, Math.round(GRID_STEP * tileScale))

  const tile = document.createElement('canvas')
  tile.width = tileSize
  tile.height = tileSize
  const tctx = tile.getContext('2d')
  if (!tctx) return null

  tctx.setTransform(tileScale, 0, 0, tileScale, 0, 0)
  tctx.fillStyle = palette.ink
  tctx.globalAlpha = palette.restAlpha
  tctx.beginPath()
  tctx.arc(GRID_HALF_STEP, GRID_HALF_STEP, DOT_BASE_RADIUS, 0, TWO_PI)
  tctx.fill()

  const pattern = ctx.createPattern(tile, 'repeat')
  if (pattern && canScalePattern && typeof pattern.setTransform === 'function') {
    pattern.setTransform(new DOMMatrix().scale(1 / tileScale))
  }
  return pattern
}

function detectEnabled(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return shouldEnableDotGrid(
    window.matchMedia(FINE_HOVER_QUERY).matches,
    window.matchMedia(REDUCED_MOTION_QUERY).matches,
  )
}

/**
 * Interactive monochrome dot-grid background for desktop fine-pointer devices.
 *
 * Replaces `body`'s static CSS radial-gradient dot grid (via `html[data-dot-grid="active"]`)
 * with a scroll-locked canvas that gently parts, swells, and brightens dots around the cursor,
 * snaps a 5px instrument crosshair (`+`) to the nearest grid point, and emits radial waves on click.
 * Consumes zero CPU when idle and disables itself completely on touch or reduced-motion devices.
 */
export function InteractiveDotGrid() {
  const [enabled, setEnabled] = useState(detectEnabled)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  // Track device pointer capability and reduced-motion preference dynamically.
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const hoverMq = window.matchMedia(FINE_HOVER_QUERY)
    const motionMq = window.matchMedia(REDUCED_MOTION_QUERY)

    const sync = () => {
      setEnabled(shouldEnableDotGrid(hoverMq.matches, motionMq.matches))
    }
    sync()
    hoverMq.addEventListener('change', sync)
    motionMq.addEventListener('change', sync)
    return () => {
      hoverMq.removeEventListener('change', sync)
      motionMq.removeEventListener('change', sync)
    }
  }, [])

  useEffect(() => {
    if (!enabled) {
      delete document.documentElement.dataset.dotGrid
      return
    }
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const root = document.documentElement
    root.dataset.dotGrid = 'active'

    let viewW = 0
    let viewH = 0
    let dpr = 1
    let palette = readThemePalette()
    let restPattern: CanvasPattern | null = null

    let targetX = 0
    let targetY = 0
    let curX = 0
    let curY = 0
    let pointerInside = false
    let pointerPresence = 0
    let lastMoveTime = 0
    let lastFrameTime = 0
    let rafId = 0

    const waves: ClickWave[] = []
    const activeWaves: ActiveWaveFrame[] = []
    const dirtyBoxes: GridBox[] = []

    const rebuildPattern = () => {
      palette = readThemePalette()
      restPattern = buildRestPattern(ctx, palette, dpr)
    }

    const resizeCanvas = () => {
      const nextW = canvas.clientWidth || window.innerWidth
      const nextH = canvas.clientHeight || window.innerHeight
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2)
      const dprChanged = nextDpr !== dpr
      viewW = nextW
      viewH = nextH
      dpr = nextDpr
      canvas.width = Math.max(1, Math.round(viewW * dpr))
      canvas.height = Math.max(1, Math.round(viewH * dpr))
      if (dprChanged || !restPattern) {
        rebuildPattern()
      }
    }

    const cancelLoop = () => {
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId)
        rafId = 0
      }
      lastFrameTime = 0
    }

    const pushDirtyBox = (
      cx: number,
      cy: number,
      radius: number,
      originX: number,
      originY: number,
      maxCol: number,
      maxRow: number,
    ) => {
      const c0 = Math.max(0, Math.floor((cx - radius - originX - GRID_HALF_STEP) / GRID_STEP))
      const c1 = Math.min(maxCol, Math.ceil((cx + radius - originX - GRID_HALF_STEP) / GRID_STEP))
      const r0 = Math.max(0, Math.floor((cy - radius - originY - GRID_HALF_STEP) / GRID_STEP))
      const r1 = Math.min(maxRow, Math.ceil((cy + radius - originY - GRID_HALF_STEP) / GRID_STEP))
      if (c0 <= c1 && r0 <= r1) {
        dirtyBoxes.push({ c0, c1, r0, r1 })
      }
    }

    const drawFrame = (now: number) => {
      if (viewW <= 0 || viewH <= 0) return

      const scrollX = window.scrollX
      const scrollY = window.scrollY
      const originX = scrollGridOffset(scrollX, GRID_STEP)
      const originY = scrollGridOffset(scrollY, GRID_STEP)

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, viewW, viewH)

      // 1. Paint static rest grid across the viewport in a single tiled fillRect.
      if (restPattern) {
        ctx.save()
        ctx.translate(originX, originY)
        ctx.fillStyle = restPattern
        ctx.fillRect(-originX, -originY, viewW, viewH)
        ctx.restore()
      }

      // Collect active click waves and drop finished ones.
      activeWaves.length = 0
      for (let i = waves.length - 1; i >= 0; i--) {
        const w = waves[i]
        const elapsed = now - w.start
        if (elapsed >= WAVE_DURATION_MS) {
          waves.splice(i, 1)
          continue
        }
        const progress = Math.max(0, elapsed / WAVE_DURATION_MS)
        const inv = 1 - progress
        activeWaves.push({
          x: w.docX - scrollX,
          y: w.docY - scrollY,
          radius: easeOutCubic(progress) * WAVE_MAX_RADIUS,
          strength: inv * inv,
        })
      }

      const hasPointer = pointerPresence > PRESENCE_EPSILON
      if (!hasPointer && activeWaves.length === 0) return

      const maxCol = Math.ceil((viewW - originX) / GRID_STEP)
      const maxRow = Math.ceil((viewH - originY) / GRID_STEP)

      // 2. Compute grid-aligned dirty boxes around pointer and active waves.
      dirtyBoxes.length = 0
      if (hasPointer) {
        pushDirtyBox(curX, curY, CURSOR_RADIUS + GRID_STEP, originX, originY, maxCol, maxRow)
      }
      for (let i = 0; i < activeWaves.length; i++) {
        const aw = activeWaves[i]
        pushDirtyBox(
          aw.x,
          aw.y,
          aw.radius + WAVE_WIDTH * 0.5 + GRID_STEP,
          originX,
          originY,
          maxCol,
          maxRow,
        )
      }

      if (dirtyBoxes.length === 0) return

      // 3. Clear only the dirty tiles before redrawing active dots (no double-erasure).
      for (let i = 0; i < dirtyBoxes.length; i++) {
        const b = dirtyBoxes[i]
        ctx.clearRect(
          originX + b.c0 * GRID_STEP,
          originY + b.r0 * GRID_STEP,
          (b.c1 - b.c0 + 1) * GRID_STEP,
          (b.r1 - b.r0 + 1) * GRID_STEP,
        )
      }

      // 4. Redraw only dots inside the active dirty regions (deduplicated across boxes).
      const alphaSpan = palette.peakAlpha - palette.restAlpha
      const radiusSpan = DOT_MAX_RADIUS - DOT_BASE_RADIUS
      const maxAlpha = Math.min(0.65, palette.peakAlpha + 0.08)
      const maxDotRadius = DOT_MAX_RADIUS + 0.35

      ctx.fillStyle = palette.ink
      for (let bi = 0; bi < dirtyBoxes.length; bi++) {
        const b = dirtyBoxes[bi]
        for (let r = b.r0; r <= b.r1; r++) {
          const baseY = originY + GRID_HALF_STEP + r * GRID_STEP
          for (let c = b.c0; c <= b.c1; c++) {
            // Skip cells already rendered by an earlier overlapping box.
            let seen = false
            for (let j = 0; j < bi; j++) {
              const prev = dirtyBoxes[j]
              if (c >= prev.c0 && c <= prev.c1 && r >= prev.r0 && r <= prev.r1) {
                seen = true
                break
              }
            }
            if (seen) continue

            const baseX = originX + GRID_HALF_STEP + c * GRID_STEP
            let ox = 0
            let oy = 0
            let radius = DOT_BASE_RADIUS
            let alpha = palette.restAlpha

            if (hasPointer) {
              const react = dotReaction(baseX - curX, baseY - curY, CURSOR_RADIUS, CURSOR_MAX_PUSH)
              if (react.proximity > 0) {
                ox += react.offsetX * pointerPresence
                oy += react.offsetY * pointerPresence
                const p = react.proximity * pointerPresence
                radius += radiusSpan * p
                alpha += alphaSpan * p
              }
            }

            for (let wi = 0; wi < activeWaves.length; wi++) {
              const aw = activeWaves[wi]
              const wdx = baseX - aw.x
              const wdy = baseY - aw.y
              const dist = Math.hypot(wdx, wdy)
              const wAmp = waveOffset(dist, aw.radius, WAVE_WIDTH, aw.strength)
              if (wAmp > 0) {
                if (dist > 0.001) {
                  const push = (wAmp * WAVE_MAX_PUSH) / dist
                  ox += wdx * push
                  oy += wdy * push
                }
                radius += wAmp * 0.75
                alpha += wAmp * 0.24
              }
            }

            if (radius > maxDotRadius) radius = maxDotRadius
            if (alpha > maxAlpha) alpha = maxAlpha

            ctx.globalAlpha = alpha
            ctx.beginPath()
            ctx.arc(baseX + ox, baseY + oy, radius, 0, TWO_PI)
            ctx.fill()
          }
        }
      }

      // 5. Razor-sharp 5px technical crosshair (`+`) snapped to nearest grid intersection.
      if (hasPointer) {
        const snapX = Math.round(
          originX +
            GRID_HALF_STEP +
            Math.round((curX - originX - GRID_HALF_STEP) / GRID_STEP) * GRID_STEP,
        )
        const snapY = Math.round(
          originY +
            GRID_HALF_STEP +
            Math.round((curY - originY - GRID_HALF_STEP) / GRID_STEP) * GRID_STEP,
        )
        ctx.globalAlpha = palette.crosshairAlpha * pointerPresence
        // Three non-overlapping 1px rects keep the intersection pixel uniform in alpha.
        ctx.fillRect(snapX - 2, snapY, 5, 1)
        ctx.fillRect(snapX, snapY - 2, 1, 2)
        ctx.fillRect(snapX, snapY + 1, 1, 2)
      }

      ctx.globalAlpha = 1
    }

    const tick = (now: number) => {
      rafId = 0
      if (document.hidden) return

      const dt = lastFrameTime > 0 ? Math.min(50, Math.max(0, now - lastFrameTime)) : 16
      lastFrameTime = now

      const targetPresence = pointerInside ? 1 : 0
      const posFactor = 1 - Math.exp(-dt * 0.022)
      const presenceFactor = 1 - Math.exp(-dt * (pointerInside ? 0.024 : 0.012))

      curX += (targetX - curX) * posFactor
      curY += (targetY - curY) * posFactor
      pointerPresence += (targetPresence - pointerPresence) * presenceFactor

      const posDelta = Math.hypot(targetX - curX, targetY - curY)
      const presenceDelta = Math.abs(targetPresence - pointerPresence)
      const idleEnough = !pointerInside || now - lastMoveTime > IDLE_SETTLE_MS

      if (posDelta < POS_EPSILON) {
        curX = targetX
        curY = targetY
      }
      if (presenceDelta < PRESENCE_EPSILON) {
        pointerPresence = targetPresence
      }

      drawFrame(now)

      const needsNextFrame =
        waves.length > 0 ||
        posDelta >= POS_EPSILON ||
        presenceDelta >= PRESENCE_EPSILON ||
        !idleEnough

      if (needsNextFrame) {
        rafId = window.requestAnimationFrame(tick)
      } else {
        lastFrameTime = 0
      }
    }

    const scheduleFrame = () => {
      if (document.hidden || rafId !== 0) return
      rafId = window.requestAnimationFrame(tick)
    }

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      const now = performance.now()
      targetX = e.clientX
      targetY = e.clientY
      if (!pointerInside && pointerPresence <= PRESENCE_EPSILON) {
        curX = targetX
        curY = targetY
      }
      pointerInside = true
      lastMoveTime = now
      scheduleFrame()
    }

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      const now = performance.now()
      targetX = e.clientX
      targetY = e.clientY
      if (!pointerInside && pointerPresence <= PRESENCE_EPSILON) {
        curX = targetX
        curY = targetY
      }
      pointerInside = true
      lastMoveTime = now
      if (waves.length >= MAX_ACTIVE_WAVES) waves.shift()
      waves.push({
        docX: e.clientX + window.scrollX,
        docY: e.clientY + window.scrollY,
        start: now,
      })
      scheduleFrame()
    }

    const onPointerExit = () => {
      if (!pointerInside && pointerPresence <= PRESENCE_EPSILON) return
      pointerInside = false
      scheduleFrame()
    }

    const onScroll = () => {
      scheduleFrame()
    }

    const onResize = () => {
      resizeCanvas()
      scheduleFrame()
    }

    const onVisibilityChange = () => {
      if (document.hidden) {
        cancelLoop()
        waves.length = 0
      } else {
        scheduleFrame()
      }
    }

    const themeObserver = new MutationObserver(() => {
      rebuildPattern()
      scheduleFrame()
    })
    themeObserver.observe(root, { attributes: true, attributeFilter: ['class'] })

    resizeCanvas()
    drawFrame(performance.now())

    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('pointerdown', onPointerDown, { passive: true })
    root.addEventListener('mouseleave', onPointerExit, { passive: true })
    window.addEventListener('blur', onPointerExit, { passive: true })
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onResize, { passive: true })
    document.addEventListener('visibilitychange', onVisibilityChange)

    return () => {
      cancelLoop()
      themeObserver.disconnect()
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerdown', onPointerDown)
      root.removeEventListener('mouseleave', onPointerExit)
      window.removeEventListener('blur', onPointerExit)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      delete root.dataset.dotGrid
    }
  }, [enabled])

  if (!enabled) return null

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full"
    />
  )
}
