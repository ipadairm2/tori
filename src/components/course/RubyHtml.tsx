import { cn } from '@/lib/utils'

/**
 * Kotodori stores pre-built furigana as HTML strings (patternRuby, jaRuby:
 * `<ruby>漢字<rp>(</rp><rt>かんじ</rt><rp>)</rp></ruby>`). Only ruby markup is
 * kept; every other tag is stripped, so the string can't inject anything.
 */
const ALLOWED = /^<\/?(ruby|rt|rp|br)\s*\/?>$/i

export function sanitizeRuby(html: string): string {
  return html.replace(/<[^>]*>/g, (tag) => (ALLOWED.test(tag) ? tag.toLowerCase() : ''))
}

export function RubyHtml({ html, fallback, className }: { html?: string; fallback: string; className?: string }) {
  if (!html) return <span lang="ja" className={className}>{fallback}</span>
  return <span lang="ja" className={cn(className)} dangerouslySetInnerHTML={{ __html: sanitizeRuby(html) }} />
}
