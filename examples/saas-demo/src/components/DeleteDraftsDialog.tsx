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
  Badge,
  Button,
  useToast,
} from '@code-sherpas/pharos-react';
import { DRAFTS } from '../data';

/**
 * Deleting every draft, confirmed in an AlertDialog whose content does not
 * start with its question nor end with its actions: a «Cannot be undone»
 * label comes first and a note on published projects comes last. In a low
 * window the question still sticks to the panel's very top edge and the
 * actions to its bottom edge, so nothing shows past them
 * (e2e/low-window-leading-content.spec.ts).
 */
export function DeleteDraftsDialog() {
  const toast = useToast();

  function deleteDrafts() {
    toast.add({ id: 'drafts-deleted', title: 'Drafts deleted.', variant: 'success' });
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger render={<Button intent="secondary">Delete every draft</Button>} />
      <AlertDialogContent>
        <Badge variant="warning" className="leading-label">
          Cannot be undone
        </Badge>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete every draft?</AlertDialogTitle>
          <AlertDialogDescription>These drafts are deleted for everyone.</AlertDialogDescription>
        </AlertDialogHeader>
        <ul className="leave-list" aria-label="Drafts">
          {DRAFTS.map(function draft(name) {
            return <li key={name}>{name}</li>;
          })}
        </ul>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep the drafts</AlertDialogCancel>
          <AlertDialogAction intent="destructive" onClick={deleteDrafts}>
            Delete drafts
          </AlertDialogAction>
        </AlertDialogFooter>
        <p className="trailing-note">Published projects are not affected.</p>
      </AlertDialogContent>
    </AlertDialog>
  );
}
