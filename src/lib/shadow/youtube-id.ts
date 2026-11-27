/** The 11-character video id from a YouTube link or a bare id; null for anything else. */
export function youtubeId(input: string): string | null {
  const text = input.trim()
  if (/^[\w-]{11}$/.test(text)) return text
  let url: URL
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`)
  } catch {
    return null
  }
  const host = url.hostname.replace(/^(www|m|music)\./, '')
  const [first, second] = url.pathname.slice(1).split('/')
  const id =
    host === 'youtu.be'
      ? first
      : host === 'youtube.com' || host === 'youtube-nocookie.com'
        ? first === 'watch'
          ? url.searchParams.get('v')
          : ['shorts', 'embed', 'live'].includes(first)
            ? second
            : null
        : null
  return id && /^[\w-]{11}$/.test(id) ? id : null
}
