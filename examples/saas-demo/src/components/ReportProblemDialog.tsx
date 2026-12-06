import { useState, type FormEvent } from 'react';
import {
  Badge,
  Button,
  Checkbox,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Input,
  Textarea,
  useToast,
} from '@code-sherpas/pharos-react';

/**
 * Reporting a problem, in a centered Dialog (full screen below the compact
 * width) whose content does not start with its header nor end with its
 * footer: a «Beta» label comes first and a note on when we reply comes last.
 * In a low window the header still sticks to the panel's very top edge and
 * the footer to its bottom edge, so nothing shows above the title or below
 * the actions, and the field with the focus is never covered by them
 * (e2e/low-window-leading-content.spec.ts).
 */
export function ReportProblemDialog() {
  const [open, setOpen] = useState(false);
  const toast = useToast();

  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setOpen(false);
    toast.add({ id: 'problem-reported', title: 'Report sent.', variant: 'success' });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button intent="secondary">Report a problem</Button>} />
      <DialogContent>
        <Badge variant="info" className="leading-label">
          Beta
        </Badge>
        <DialogHeader>
          <DialogTitle>Report a problem</DialogTitle>
          <DialogDescription>Tell us what went wrong and where.</DialogDescription>
        </DialogHeader>
        <form id="report-problem-form" className="leave-body" onSubmit={send}>
          <div className="field">
            <label htmlFor="problem-summary">Summary</label>
            <Input id="problem-summary" />
          </div>
          <div className="field">
            <label htmlFor="problem-page">Page where it happened</label>
            <Input id="problem-page" />
          </div>
          <div className="field">
            <label htmlFor="problem-details">What happened</label>
            <Textarea id="problem-details" rows={4} />
          </div>
          <div className="field">
            <label htmlFor="problem-email">Email for our reply</label>
            <Input id="problem-email" type="email" autoComplete="email" />
          </div>
          <label className="leave-drafts">
            <Checkbox />
            Include my browser details
          </label>
        </form>
        <DialogFooter>
          <DialogClose render={<Button intent="ghost">Cancel</Button>} />
          <Button type="submit" form="report-problem-form">
            Send report
          </Button>
        </DialogFooter>
        <p className="trailing-note">We reply within two working days.</p>
      </DialogContent>
    </Dialog>
  );
}
