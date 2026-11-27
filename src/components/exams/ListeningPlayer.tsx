import { useEffect, useId, useState, useSyncExternalStore } from 'react'
import type {
  ExamFuriganaMap,
  ExamQuestion,
  MondaiFormat,
} from '@/lib/tori/exam-types'
import { L } from '@/lib/lang'
import { useT } from '@/lib/tori/gloss'
import {
  cancelSpeech,
  getActiveSpeechId,
  isSpeechSupported,
  speak,
  speakSequence,
  subscribeSpeech,
} from '@/lib/exams/speech'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { ExamText } from './ExamText'
import { ListeningVisual } from './ListeningVisual'

export function ListeningPlayer({
  question: q,
  format,
  selectedIndex,
  revealed,
  onSelectChoice,
  furiganaMap,
  showFurigana,
}: {
  question: ExamQuestion
  format: MondaiFormat
  selectedIndex?: number
  revealed: boolean
  onSelectChoice?: (i: number) => void
  furiganaMap: ExamFuriganaMap
  showFurigana: boolean
}) {
  const t = useT(),
    id = useId()
  const active = useSyncExternalStore(
    subscribeSpeech,
    getActiveSpeechId,
    () => null,
  )
  const [rate, setRate] = useState(0.9),
    [turn, setTurn] = useState<number | null>(null)
  const turns = q.dialogue ?? []
  useEffect(() => () => cancelSpeech(), [])
  const playing = active === id
  return (
    <div className="space-y-3 rounded-lg border bg-muted/30 p-3">
      {q.visual && (
        <ListeningVisual
          visual={q.visual}
          selectedIndex={selectedIndex}
          answerIndex={q.answerIndex}
          revealed={revealed}
          onSelectChoice={onSelectChoice}
        />
      )}
      {q.sceneNote &&
        (q.visual ? (
          <details>
            <summary className="cursor-pointer text-xs">
              {t({ en: 'Text Description (Hint)', vi: 'Mô Tả Tranh (Gợi Ý)' })}
            </summary>
            <p className="mt-2 text-sm text-muted-foreground">
              {t(q.sceneNote)}
            </p>
          </details>
        ) : (
          <p className="text-sm text-muted-foreground">{t(q.sceneNote)}</p>
        ))}
      <p className="text-xs text-muted-foreground">
        {t(
          format === 'quick_response'
            ? {
                en: 'Audio only: listen for three spoken replies.',
                vi: 'Chỉ nghe: chọn một trong ba câu đáp.',
              }
            : {
                en: 'Listen to the dialogue and choose an answer.',
                vi: 'Nghe hội thoại rồi chọn đáp án.',
              },
        )}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant="outline"
          disabled={!isSpeechSupported() || !turns.length}
          onClick={() =>
            playing
              ? cancelSpeech()
              : speakSequence(
                  turns.map((x) => ({ text: x.jp })),
                  { id, rate, onTurn: setTurn, onDone: () => setTurn(null) },
                )
          }
        >
          {playing ? L('Stop Audio', 'Dừng phát') : L('Play Dialogue (TTS)', 'Phát hội thoại (TTS)')}
        </Button>
        <div
          role="group"
          aria-label={L('Playback Speed', 'Tốc độ phát')}
          className="flex flex-wrap gap-1"
        >
          {[0.8, 0.9, 1].map((r) => (
            <Chip key={r} active={rate === r} onClick={() => setRate(r)}>
              {r.toFixed(1)}×
            </Chip>
          ))}
        </div>
      </div>
      {!isSpeechSupported() && (
        <p className="text-xs text-muted-foreground">
          {t({
            en: 'Speech is unavailable. Review the transcript after answering.',
            vi: 'Thiết bị chưa hỗ trợ phát âm. Xem lời thoại sau khi trả lời.',
          })}
        </p>
      )}
      {playing && turn !== null && (
        <p role="status" className="text-xs">
          {turn + 1}/{turns.length} ·{' '}
          <span lang="ja">{turns[turn]?.speaker}</span>
        </p>
      )}
      {revealed ? (
        <details>
          <summary className="cursor-pointer text-sm">
            {t({ en: 'Transcript & Translation', vi: 'Lời Thoại & Bản Dịch' })}
          </summary>
          <div className="mt-3 space-y-3">
            {turns.map((x, i) => (
              <div key={i} className="space-y-1 border-t pt-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span lang="ja" className="text-xs text-muted-foreground">
                    {x.speaker}
                  </span>
                  <Button
                    size="xs"
                    variant="ghost"
                    disabled={!isSpeechSupported()}
                    onClick={() => speak(x.jp, { id: `${id}-${i}`, rate })}
                  >
                    {L('Replay Line', 'Nghe lại câu')}
                  </Button>
                </div>
                <p>
                  <ExamText
                    text={x.jp}
                    furiganaMap={furiganaMap}
                    showFurigana={showFurigana}
                  />
                </p>
                <p className="text-sm text-muted-foreground">{t(x)}</p>
              </div>
            ))}
          </div>
        </details>
      ) : (
        <p className="text-xs text-muted-foreground">
          {t({
            en: 'Transcript unlocks after checking or submitting.',
            vi: 'Lời thoại mở sau khi xem đáp án hoặc nộp bài.',
          })}
        </p>
      )}
    </div>
  )
}
