import { describe, expect, it } from 'vitest'
import { youtubeId } from './youtube-id'

describe('youtubeId', () => {
  it('reads the usual link shapes', () => {
    for (const link of [
      'dQw4w9WgXcQ',
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10',
      'youtu.be/dQw4w9WgXcQ?si=x',
      'https://m.youtube.com/shorts/dQw4w9WgXcQ',
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
    ])
      expect(youtubeId(link)).toBe('dQw4w9WgXcQ')
  })

  it('rejects other hosts and bad ids', () => {
    for (const link of ['https://evil.com/watch?v=dQw4w9WgXcQ', 'https://youtube.com/watch?v=short', 'hello world', ''])
      expect(youtubeId(link)).toBeNull()
  })
})
