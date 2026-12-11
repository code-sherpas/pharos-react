import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
  SelectGroup,
  SelectLabel,
  SelectSeparator,
} from './Select';
import { IconButton } from './IconButton';
import { LanguagesIcon } from '../icons/LanguagesIcon';
import {
  middleOf,
  nextFrame,
  scrollerOf,
  sendSafarisMadeUpMove,
} from '../../stories/support/madeUpMove';

/**
 * `Select` is the **listbox** half of the selection family (Decision D17):
 * pick from a known set of options, no text input. Its sibling `Combobox`
 * adds a filtering input. Both wrap Base UI and share the popup surface,
 * option styling and the `min-width: var(--anchor-width)` affordance.
 *
 * The atom owns no label / helper / error (Escuela 1, D11) — compose those
 * around it and convey error via `aria-invalid` on the trigger.
 */
const meta: Meta<typeof Select> = {
  title: 'Components/Select',
  component: Select,
  parameters: { layout: 'centered' },
  decorators: [
    (Story) => (
      <div style={{ width: 280 }}>
        <Story />
      </div>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof meta>;

const VISIBILITY = { private: 'Private', organization: 'Organization', public: 'Public' };

export const Default: Story = {
  render: () => (
    <Select items={VISIBILITY}>
      <SelectTrigger aria-label="Visibility">
        <SelectValue placeholder="Select visibility" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="private">Private</SelectItem>
        <SelectItem value="organization">Organization</SelectItem>
        <SelectItem value="public">Public</SelectItem>
      </SelectContent>
    </Select>
  ),
};

/** `defaultOpen` so the visual tests capture the popup surface and option states. */
export const OpenListbox: Story = {
  // Also captured right to left (dir="rtl" on the document).
  parameters: {
    visual: { modes: { base: { width: 1200 }, rtl: { width: 1200, direction: 'rtl' } } },
  },
  render: () => (
    <Select defaultOpen defaultValue="organization" items={VISIBILITY}>
      <SelectTrigger aria-label="Visibility">
        <SelectValue placeholder="Select visibility" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="private">Private</SelectItem>
        <SelectItem value="organization">Organization</SelectItem>
        <SelectItem value="public">Public</SelectItem>
      </SelectContent>
    </Select>
  ),
};

/** Heights match the Input/Button grid so a Select sits flush on a form row. */
const DELIVERY = {
  standard: 'Standard delivery',
  scheduled: 'Scheduled delivery to a pick-up point near your workplace, between 18:00 and 21:00',
  express: 'Express',
};

/** Options longer than the trigger wrap onto as many lines as they need; the
 * check mark stays on the first line. `defaultOpen` so the visual tests capture it. */
export const LongOptions: Story = {
  render: () => (
    <Select defaultOpen defaultValue="scheduled" items={DELIVERY}>
      <SelectTrigger aria-label="Delivery">
        <SelectValue placeholder="Select delivery" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="standard">{DELIVERY.standard}</SelectItem>
        <SelectItem value="scheduled">{DELIVERY.scheduled}</SelectItem>
        <SelectItem value="express">{DELIVERY.express}</SelectItem>
      </SelectContent>
    </Select>
  ),
};

export const Sizes: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {(['sm', 'md', 'lg'] as const).map((size) => (
        <Select key={size} items={{ a: 'Option A', b: 'Option B' }}>
          <SelectTrigger size={size} aria-label={`Size ${size}`}>
            <SelectValue placeholder={`Size ${size}`} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="a">Option A</SelectItem>
            <SelectItem value="b">Option B</SelectItem>
          </SelectContent>
        </Select>
      ))}
    </div>
  ),
};

/** Multi-select via the `multiple` axis: chips would normally render in the
 * trigger; here the controlled value count is shown for clarity. The popup
 * stays open as selections accumulate. */
export const Multiple: Story = {
  render: function MultipleStory() {
    const [value, setValue] = useState<string[]>(['admin']);
    return (
      <Select multiple value={value} onValueChange={setValue}>
        <SelectTrigger aria-label="Roles">
          <SelectValue placeholder="Pick roles">
            {(v: string[]) => (v.length ? `${v.length} selected` : 'Pick roles')}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="admin">Admin</SelectItem>
          <SelectItem value="editor">Editor</SelectItem>
          <SelectItem value="viewer">Viewer</SelectItem>
        </SelectContent>
      </Select>
    );
  },
};

export const Grouped: Story = {
  render: () => (
    <Select
      defaultOpen
      items={{
        orange: 'Orange',
        lemon: 'Lemon',
        strawberry: 'Strawberry',
        blueberry: 'Blueberry',
      }}
    >
      <SelectTrigger aria-label="Fruit">
        <SelectValue placeholder="Pick a fruit" />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          <SelectLabel>Citrus</SelectLabel>
          <SelectItem value="orange">Orange</SelectItem>
          <SelectItem value="lemon">Lemon</SelectItem>
        </SelectGroup>
        <SelectSeparator />
        <SelectGroup>
          <SelectLabel>Berries</SelectLabel>
          <SelectItem value="strawberry">Strawberry</SelectItem>
          <SelectItem value="blueberry">Blueberry</SelectItem>
        </SelectGroup>
      </SelectContent>
    </Select>
  ),
};

/** Error state via the standard `aria-invalid` attribute on the trigger. */
/** Opened from an icon-only button (`render`): the trigger is the IconButton, with no field chrome or chevron. */
export const FromIconButton: Story = {
  render: function FromIconButtonStory() {
    return (
      <Select
        defaultValue="en"
        items={[
          { value: 'en', label: 'English' },
          { value: 'es', label: 'Español' },
        ]}
      >
        <SelectTrigger render={<IconButton intent="secondary" aria-label="Language: English" />}>
          <LanguagesIcon />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="en">English</SelectItem>
          <SelectItem value="es">Español</SelectItem>
        </SelectContent>
      </Select>
    );
  },
};

export const Invalid: Story = {
  render: () => (
    <Select items={VISIBILITY}>
      <SelectTrigger aria-label="Visibility" aria-invalid>
        <SelectValue placeholder="Select visibility" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="private">Private</SelectItem>
        <SelectItem value="public">Public</SelectItem>
      </SelectContent>
    </Select>
  ),
};

export const Disabled: Story = {
  render: () => (
    <Select disabled items={VISIBILITY}>
      <SelectTrigger aria-label="Visibility">
        <SelectValue placeholder="Select visibility" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="private">Private</SelectItem>
      </SelectContent>
    </Select>
  ),
};

const MANY_OPTIONS = Array.from({ length: 40 }, function optionName(_, index) {
  return `Option ${index + 1}`;
});

/** The mouse rests where the listbox opens and has not moved since: the
 * listbox never saw it. The keys move the focus down the options, the list
 * scrolls them under the still mouse, and Safari sends a `mousemove` with no
 * movement to the option now under it — on a busy machine before the
 * `scroll` event, which waits for the next frame. That move does not take
 * the option the keys reached; only a real move of the mouse does (ARIA APG
 * listbox). The play function sends Safari's move itself, right after the
 * scroll, in every engine: the order a busy Safari gives. */
export const MouseRestingWhereItOpens: Story = {
  parameters: {
    // A behaviour, not a look: OpenListbox and LongOptions capture the list.
    visual: { disable: true },
  },
  render: () => (
    <Select>
      <SelectTrigger aria-label="Option">
        <SelectValue placeholder="Pick an option" />
      </SelectTrigger>
      <SelectContent>
        {MANY_OPTIONS.map(function optionItem(name) {
          return (
            <SelectItem key={name} value={name}>
              {name}
            </SelectItem>
          );
        })}
      </SelectContent>
    </Select>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const page = within(canvasElement.ownerDocument.body);
    canvas.getByRole('combobox', { name: 'Option' }).focus();
    await userEvent.keyboard('{Enter}');
    const first = await page.findByRole('option', { name: 'Option 1' });
    await waitFor(() => expect(first).toHaveFocus());
    const list = scrollerOf(first);
    await expect(list.scrollTop).toBe(0);
    const mouse = middleOf(list);

    const reached = page.getByRole('option', { name: 'Option 30' });
    // The keys' step, and the scroll it brings, in one go: WebKit brings a
    // focused option into view later than `focus()` returns.
    reached.focus({ preventScroll: true });
    reached.scrollIntoView({ block: 'nearest' });
    const scrolled = list.scrollTop;
    sendSafarisMadeUpMove(mouse);
    await expect(scrolled).toBeGreaterThan(0);

    await nextFrame();
    await nextFrame();
    await expect(reached).toHaveFocus();
    await expect(reached).toHaveAttribute('data-highlighted');
  },
};
