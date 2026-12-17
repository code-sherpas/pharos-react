import { useState } from 'react';
import {
  Button,
  CopyButton,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  useToast,
} from '@code-sherpas/pharos-react';

const ROLES = { admin: 'Admin', editor: 'Editor', viewer: 'Viewer' };

/** Anyone with it joins the team as a Viewer; shown so the person sees what they copy. */
export const INVITE_LINK = 'https://nimbus.io/join/k7Qp-2mXr';

/** The role's name as the person read it in the list, or its value if it has none. */
function roleName(role: string): string {
  const names: Partial<Record<string, string>> = ROLES;
  return names[role] ?? role;
}

/** An invite that was sent: to whom, and with which role. */
export interface SentInvite {
  email: string;
  role: string;
}

interface InviteDialogProps {
  /** Called once an invite is sent, so the page can record it (the Dashboard's recent activity). */
  onInvite?: (invite: SentInvite) => void;
}

/**
 * A centered confirmation/short-form Dialog. Like NewProjectSheet, it embeds a
 * Select so the harness proves a listbox opened from INSIDE a centered modal
 * still stacks above the panel (the nested-overlay z-index case, in the Dialog
 * shape this time). The invite link is shown in a read-only field with a
 * CopyButton beside it — copying from inside a modal, where the popover that
 * offers the link to copy by hand when the browser refuses the clipboard must
 * open above the panel and take the focus (e2e/copy-button.spec.ts). "Send me
 * a preview" raises a toast while the modal is open, which must paint above it
 * (D29: toast 1700 > modal 1400). Sending it says so in a toast, hands the
 * invite to the page and empties the field for the next one.
 */
export function InviteDialog({ onInvite }: InviteDialogProps) {
  const [role, setRole] = useState('editor');
  const [email, setEmail] = useState('');
  const [open, setOpen] = useState(false);
  const toast = useToast();
  // Unavailable until there is an address, the focusable way (aria-disabled):
  // it keeps its place in the tab order and, pressed, points at what is
  // missing instead of doing nothing.
  const canSend = email.trim() !== '';

  function send() {
    if (!canSend) {
      document.getElementById('invite-email')?.focus();
      return;
    }
    const sent = { email: email.trim(), role: roleName(role) };
    onInvite?.(sent);
    setEmail('');
    setOpen(false);
    // The outcome, said where the person is looking and announced: the
    // activity entry it adds may land below what they are reading.
    toast.add({ title: `Invite sent to ${sent.email}.`, variant: 'success' });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button size="sm">Invite teammate</Button>} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Invite teammate</DialogTitle>
          <DialogDescription>Send an invite to join your team.</DialogDescription>
        </DialogHeader>

        <div className="field">
          <label htmlFor="invite-email">Email</label>
          <Input
            id="invite-email"
            type="email"
            placeholder="teammate@company.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
            }}
          />
          {!canSend && (
            <p id="invite-email-hint" className="hint-text">
              Add an email to send the invite.
            </p>
          )}
        </div>

        <div className="field">
          <label id="invite-role-label">Role</label>
          <Select items={ROLES} value={role} onValueChange={(v) => setRole(v ?? '')}>
            <SelectTrigger aria-labelledby="invite-role-label">
              <SelectValue placeholder="Select role" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="admin">Admin</SelectItem>
              <SelectItem value="editor">Editor</SelectItem>
              <SelectItem value="viewer">Viewer</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="field">
          <label htmlFor="invite-link">Or share this link</label>
          <div className="copy-row">
            <Input id="invite-link" readOnly value={INVITE_LINK} />
            <CopyButton
              value={INVITE_LINK}
              copiedLabel="Copied"
              failedLabel="The invite link couldn't be copied"
              manualCopyHint="Select it and copy it with Ctrl+C, or press and hold on a phone."
            >
              Copy
            </CopyButton>
          </div>
        </div>

        <DialogFooter>
          <Button
            intent="secondary"
            onClick={() => toast.add({ title: 'Preview sent to your inbox.', variant: 'success' })}
          >
            Send me a preview
          </Button>
          <DialogClose render={<Button intent="ghost">Cancel</Button>} />
          <Button
            aria-disabled={!canSend}
            aria-describedby={canSend ? undefined : 'invite-email-hint'}
            onClick={send}
          >
            Send invite
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
