import { describe, expect, it } from 'vitest'
import { fillDiameter, trackFill } from './hover-fill'

function fakeElement(children: object[] = []) {
  const vars: Record<string, string> = {}
  const el = {
    vars,
    dataset: {} as Record<string, string>,
    offsetWidth: 100,
    style: { setProperty: (k: string, v: string) => void (vars[k] = v) },
    getBoundingClientRect: () => ({ left: 10, top: 20, width: 100, height: 40 }),
    contains: (n: unknown) => children.includes(n as object),
    closest: () => el,
  }
  return el
}

const event = (el: object, over: Partial<Record<string, unknown>> = {}) =>
  ({ target: el, relatedTarget: null, pointerType: 'mouse', clientX: 10, clientY: 40, ...over }) as unknown as PointerEvent

describe('hover fill', () => {
  it('sizes the circle to reach the farthest corner', () => {
    expect(fillDiameter(0, 0, 30, 40)).toBe(100)
    expect(fillDiameter(15, 20, 30, 40)).toBe(50)
  })

  it('grows from the entry point and shrinks toward the exit point', () => {
    const el = fakeElement()
    trackFill(event(el), true)
    expect(el.vars['--fx-x']).toBe('0px')
    expect(el.vars['--fx-y']).toBe('20px')
    expect(el.dataset).toHaveProperty('fxIn')
    trackFill(event(el, { clientX: 110, clientY: 60 }), false)
    expect(el.vars['--fx-x']).toBe('100px')
    expect(el.vars['--fx-y']).toBe('40px')
    expect(el.dataset).not.toHaveProperty('fxIn')
  })

  it('ignores touch and movement between the element’s own children', () => {
    const child = {}
    const el = fakeElement([child])
    trackFill(event(el, { pointerType: 'touch' }), true)
    trackFill(event(el, { relatedTarget: child }), true)
    expect(el.dataset).not.toHaveProperty('fxIn')
  })
})
