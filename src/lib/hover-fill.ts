/**
 * Position-aware hover fill. This only records where the pointer crossed an
 * `.fx` element's edge; all motion lives in index.css (`.fx`). Entry grows the
 * circle from that point, exit shrinks it toward the point of departure.
 */

/** Diameter of a circle centred on (x, y) that still reaches the farthest corner. */
export function fillDiameter(x: number, y: number, width: number, height: number): number {
  return Math.ceil(2 * Math.hypot(Math.max(x, width - x), Math.max(y, height - y)))
}

export function trackFill(e: PointerEvent, entering: boolean): void {
  // touch has no hover: a tap would leave the fill stuck on. The media query catches
  // phones that report the follow-up events as 'mouse' (seen in WebKit).
  if (e.pointerType === 'touch' || globalThis.matchMedia?.('(hover: none)').matches) return
  const el = (e.target as Element).closest<HTMLElement>('.fx')
  // moving between an element's own children is neither entry nor exit
  if (!el || el.contains(e.relatedTarget as Node | null)) return
  const box = el.getBoundingClientRect()
  const x = e.clientX - box.left
  const y = e.clientY - box.top
  el.style.setProperty('--fx-x', `${x}px`)
  el.style.setProperty('--fx-y', `${y}px`)
  el.style.setProperty('--fx-d', `${fillDiameter(x, y, box.width, box.height)}px`)
  // integers for the coordinate readout on indexed tiles
  el.style.setProperty('--fx-ix', String(Math.max(0, Math.round(x))))
  el.style.setProperty('--fx-iy', String(Math.max(0, Math.round(y))))
  if (entering) {
    el.dataset.fxOn = ''
    void el.offsetWidth // commit the collapsed circle at the new point before growing it
    el.dataset.fxIn = ''
  } else {
    delete el.dataset.fxIn
  }
}

export function initHoverFill(): void {
  document.addEventListener('pointerover', (e) => trackFill(e, true), { passive: true })
  document.addEventListener('pointerout', (e) => trackFill(e, false), { passive: true })
}
