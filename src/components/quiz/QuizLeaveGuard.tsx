import { useBlocker } from '@tanstack/react-router'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { L } from '@/lib/lang'

/**
 * Blocks in-app navigation while a quiz session is running and asks for
 * confirmation; also arms the browser's beforeunload prompt for tab
 * closes/reloads. Render it inside the session page with `active` true
 * during the question/feedback phases only.
 */
export function QuizLeaveGuard({ active }: { active: boolean }) {
  const blocker = useBlocker({
    shouldBlockFn: () => active,
    disabled: !active,
    enableBeforeUnload: () => active,
    withResolver: true,
  })

  return (
    <Dialog
      open={blocker.status === 'blocked'}
      onOpenChange={(open) => {
        if (!open) blocker.reset?.()
      }}
    >
      <DialogContent className="max-w-sm" showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>{L('Leave This Quiz?', 'Rời khỏi bài luyện tập?')}</DialogTitle>
          <DialogDescription>
            {L(
              "The session isn't finished — your progress so far will be lost.",
              'Phiên luyện tập chưa xong, kết quả hiện tại sẽ bị mất.',
            )}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => blocker.reset?.()}>
            {L('Keep Practicing', 'Học tiếp')}
          </Button>
          <Button variant="destructive" onClick={() => blocker.proceed?.()}>
            {L('Leave Quiz', 'Rời khỏi')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
