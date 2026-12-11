// Contracts shared by the shadow player and deploy/shadow/app.py.
import type { ParsedSegment } from '@/lib/data/parse-sentence'
import type { Lang } from '@/lib/lang'

export interface Cue {
  /** seconds */
  start: number
  end: number
  text: string
  vi?: string
  en?: string
}

/** The `ready` event of POST /shadow-api/v1/ingest. */
export interface ShadowPayload {
  videoId: string
  title: string
  origin: 'youtube-manual' | 'youtube-auto'
  cues: Cue[]
}

export interface ShadowSession {
  /** YouTube video id, or `local:<size>:<file name>` */
  id: string
  title: string
  videoId?: string
  /** local media only: the file to ask for again after a reload */
  fileName?: string
  origin: ShadowPayload['origin'] | 'upload'
  cues: Cue[]
  /** parsed cues, one entry per cue; carries the dictionary entries, so word lookups work offline */
  analysis?: { lang: Lang; v?: number; segments: ParsedSegment[][] }
  offsetMs: number
  updatedAt: number
}
