import { describe, expect, it } from 'vitest'
import { sanitizeRuby } from './RubyHtml'

describe('sanitizeRuby', () => {
  it('keeps ruby markup', () => {
    const html = '<ruby>漢字<rp>(</rp><rt>かんじ</rt><rp>)</rp></ruby>'
    expect(sanitizeRuby(html)).toBe(html)
  })
  it('strips every other tag and attributes', () => {
    expect(sanitizeRuby('<img src=x onerror=alert(1)><b>a</b><ruby class="x">b</ruby>')).toBe('ab</ruby>')
  })
})
