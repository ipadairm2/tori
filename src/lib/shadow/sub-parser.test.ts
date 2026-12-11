import { describe, expect, it } from 'vitest'
import { mergeVi, missingTranslations, parseSubtitles, withTranslations } from './sub-parser'

describe('parseSubtitles', () => {
  it('sorts SRT, drops empty captions and clamps overlaps', () => {
    const srt = '\uFEFF2\r\n00:00:02,000 --> 00:00:03,000\r\n次\r\n\r\n' +
      '1\r\n00:00:01,000 --> 00:00:02,500\r\n<i>最初</i>\r\n\r\n' +
      '3\r\n00:00:02,750 --> 00:00:03,000\r\n<i></i>\r\n'
    expect(parseSubtitles(srt)).toEqual([
      { start: 1, end: 2, text: '最初' },
      { start: 2, end: 3, text: '次' },
    ])
  })

  it('handles VTT comments, cue identifiers, optional hours, and timing settings', () => {
    const vtt = 'WEBVTT\n\nNOTE ignore\n00:00.000 --> 00:01.000\nSkip\n\n' +
      'intro\n00:02.250 --> 00:03.000 align:start\n<v Name>Xin</v>\nchào\n\n' +
      '00:00:05.000 --> 00:00:06.000\nTạm biệt'
    expect(parseSubtitles(vtt)).toEqual([
      { start: 2.25, end: 3, text: 'Xin\nchào' },
      { start: 5, end: 6, text: 'Tạm biệt' },
    ])
  })
})

it('attaches the Vietnamese caption with the greatest positive overlap', () => {
  const ja = [{ start: 1, end: 5, text: '日' }, { start: 6, end: 7, text: '本' }]
  const vi = [{ start: 0, end: 2, text: 'a' }, { start: 2, end: 5, text: 'b' }]
  expect(mergeVi(ja, vi)).toEqual([{ ...ja[0], vi: 'b' }, ja[1]])
  expect(ja[0]).not.toHaveProperty('vi')
})

describe('translations per language', () => {
  const cues = [
    { start: 0, end: 1, text: '一', vi: 'Một' },
    { start: 1, end: 2, text: '二' },
  ]
  it('lists the lines still missing a translation in that language', () => {
    expect(missingTranslations(cues, 'vi')).toEqual([1])
    expect(missingTranslations(cues, 'en')).toEqual([0, 1])
  })
  it('writes translations without touching other lines or the other language', () => {
    const next = withTranslations(cues, 'en', [1], ['Two'])
    expect(next[1].en).toBe('Two')
    expect(next[0]).toBe(cues[0])
    expect(next[0].vi).toBe('Một')
    expect(cues[1]).not.toHaveProperty('en')
  })
})
