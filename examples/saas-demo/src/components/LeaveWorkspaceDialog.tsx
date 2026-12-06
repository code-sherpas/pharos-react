import { useState } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
  Button,
  Checkbox,
} from '@code-sherpas/pharos-react';
import { WORKSPACE_ACCESS } from '../data';

/**
 * Leaving the workspace asks first, and the confirmation is long: it lists
 * everything the person stops reaching, and ends with a choice about their
 * drafts. In a low window (a phone turned sideways, a small laptop window,
 * 400 % zoom) it is taller than the screen, so the question stays pinned at
 * the top, «Stay in Nimbus» / «Leave Nimbus» at the bottom, and only the list
 * scrolls between them (e2e/low-window-dialogs.spec.ts). Leaving signs out;
 * the drafts choice is said on the action itself, since the demo keeps no
 * drafts to delete.
 */
export function LeaveWorkspaceDialog({ onLeave }: { onLeave: () => void }) {
  const [deleteDrafts, setDeleteDrafts] = useState(false);

  function changeDeleteDrafts(checked: boolean) {
    setDeleteDrafts(checked);
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger render={<Button intent="secondary">Leave Nimbus</Button>} />
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Leave Nimbus?</AlertDialogTitle>
          <AlertDialogDescription>
            You stop reaching everything below straight away. To come back, an admin has to invite
            you again.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="leave-body">
          <h3 className="leave-heading">What you stop reaching</h3>
          <ul className="leave-list">
            {WORKSPACE_ACCESS.map(function accessItem(item) {
              return <li key={item}>{item}</li>;
            })}
          </ul>
          <label className="leave-drafts">
            <Checkbox checked={deleteDrafts} onCheckedChange={changeDeleteDrafts} />
            Also delete the drafts only I can see
          </label>
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel>Stay in Nimbus</AlertDialogCancel>
          <AlertDialogAction intent="destructive" onClick={onLeave}>
            {deleteDrafts ? 'Leave Nimbus and delete my drafts' : 'Leave Nimbus'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
