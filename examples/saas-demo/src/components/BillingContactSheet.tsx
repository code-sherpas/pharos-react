import { useState, type FormEvent } from 'react';
import {
  Badge,
  Button,
  Checkbox,
  Input,
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  Textarea,
  useToast,
} from '@code-sherpas/pharos-react';

const FIELDS = [
  { id: 'billing-name', label: 'Full name', type: 'text', autoComplete: 'name' },
  { id: 'billing-email', label: 'Email', type: 'email', autoComplete: 'email' },
  { id: 'billing-phone', label: 'Phone', type: 'tel', autoComplete: 'tel' },
  { id: 'billing-company', label: 'Company', type: 'text', autoComplete: 'organization' },
  { id: 'billing-vat', label: 'VAT number', type: 'text', autoComplete: 'off' },
] as const;

/**
 * Changing the billing contact, in a Sheet whose content does not start with
 * its header nor end with its footer: a «Owner only» label comes first and a
 * note on invoices already sent comes last. In a low window the header still
 * sticks to the panel's very top edge and the footer to its bottom edge, so
 * nothing shows above the title or below the actions, and the field with the
 * focus is never covered by them (e2e/low-window-leading-content.spec.ts).
 */
export function BillingContactSheet() {
  const [open, setOpen] = useState(false);
  const toast = useToast();

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setOpen(false);
    toast.add({ id: 'billing-contact-saved', title: 'Billing contact saved.', variant: 'success' });
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={<Button intent="secondary">Change the billing contact</Button>} />
      <SheetContent>
        <Badge variant="secondary" className="leading-label">
          Owner only
        </Badge>
        <SheetHeader>
          <SheetTitle>Change the billing contact</SheetTitle>
          <SheetDescription>Invoices and payment reminders go to this person.</SheetDescription>
        </SheetHeader>
        <form id="billing-contact-form" className="leave-body" onSubmit={save}>
          {FIELDS.map(function field({ id, label, type, autoComplete }) {
            return (
              <div key={id} className="field">
                <label htmlFor={id}>{label}</label>
                <Input id={id} type={type} autoComplete={autoComplete} />
              </div>
            );
          })}
          <div className="field">
            <label htmlFor="billing-address">Billing address</label>
            <Textarea id="billing-address" rows={3} autoComplete="street-address" />
          </div>
          <label className="leave-drafts">
            <Checkbox defaultChecked />
            Send invoices to this contact
          </label>
        </form>
        <SheetFooter>
          <SheetClose render={<Button intent="ghost">Cancel</Button>} />
          <Button type="submit" form="billing-contact-form">
            Save contact
          </Button>
        </SheetFooter>
        <p className="trailing-note">Invoices already sent keep the contact they had.</p>
      </SheetContent>
    </Sheet>
  );
}
