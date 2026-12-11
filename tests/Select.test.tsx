import { describe, it, expect, vi } from 'vitest';
import { createEvent, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, useState } from 'react';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
  SelectGroup,
  SelectLabel,
  SelectSeparator,
} from '../src/components/Select';

/**
 * A minimal single-select reused across tests: a trigger showing the chosen
 * value (or a placeholder) and three options. Asserts the **listbox**
 * contract — `role="listbox"` / `option`, NOT the menu-button contract of
 * DropdownMenu.
 */
function renderSelect(props: { onValueChange?: (v: string | null) => void } = {}) {
  return render(
    <Select onValueChange={props.onValueChange}>
      <SelectTrigger aria-label="Visibility">
        <SelectValue placeholder="Select visibility" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="private">Private</SelectItem>
        <SelectItem value="organization">Organization</SelectItem>
        <SelectItem value="public">Public</SelectItem>
      </SelectContent>
    </Select>,
  );
}

describe('Select', () => {
  it('renders the trigger as a button and keeps the listbox closed initially', () => {
    renderSelect();
    expect(screen.getByRole('combobox', { name: 'Visibility' })).toBeInTheDocument();
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('shows the placeholder until a value is selected', () => {
    renderSelect();
    expect(screen.getByText('Select visibility')).toBeInTheDocument();
  });

  it('opens on trigger click and exposes listbox/option roles — not a menu', async () => {
    const user = userEvent.setup();
    renderSelect();

    await user.click(screen.getByRole('combobox', { name: 'Visibility' }));

    expect(await screen.findByRole('listbox')).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Private' })).toBeInTheDocument();
    // The listbox contract — deliberately NOT a menu.
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(screen.queryByRole('menuitem')).not.toBeInTheDocument();
  });

  it('fires onValueChange and closes after picking an option (single-select)', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    renderSelect({ onValueChange });

    await user.click(screen.getByRole('combobox', { name: 'Visibility' }));
    await user.click(await screen.findByRole('option', { name: 'Organization' }));

    expect(onValueChange).toHaveBeenCalledWith('organization', expect.anything());
    await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument());
  });

  it('reflects the selected option label in the trigger (with items)', async () => {
    const user = userEvent.setup();
    // Assert on the trigger's OWN text (the popup is portaled outside it, and
    // a document-wide `getByText` would match the still-mounted hidden option
    // rather than the trigger — a false positive). The label only resolves
    // because `items` is provided: Base UI maps value→label there, not from
    // the SelectItem children, for interactive selection too.
    render(
      <Select items={{ private: 'Private', organization: 'Organization', public: 'Public' }}>
        <SelectTrigger aria-label="Visibility">
          <SelectValue placeholder="Select visibility" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="private">Private</SelectItem>
          <SelectItem value="organization">Organization</SelectItem>
          <SelectItem value="public">Public</SelectItem>
        </SelectContent>
      </Select>,
    );
    const trigger = screen.getByRole('combobox', { name: 'Visibility' });
    await user.click(trigger);
    await user.click(await screen.findByRole('option', { name: 'Public' }));

    await waitFor(() => expect(trigger).toHaveTextContent('Public'));
    expect(trigger).not.toHaveTextContent('Select visibility');
  });

  it('shows the option label (not the raw value) for a preset value via items', () => {
    // Base UI resolves the trigger label from the root `items` map; a
    // preset/controlled value has no captured label without it. With `items`
    // the trigger shows "Organization", not the raw enum "organization".
    render(
      <Select
        defaultValue="organization"
        items={{ private: 'Private', organization: 'Organization', public: 'Public' }}
      >
        <SelectTrigger aria-label="Visibility">
          <SelectValue placeholder="Select visibility" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="private">Private</SelectItem>
          <SelectItem value="organization">Organization</SelectItem>
          <SelectItem value="public">Public</SelectItem>
        </SelectContent>
      </Select>,
    );
    expect(screen.getByRole('combobox', { name: 'Visibility' })).toHaveTextContent('Organization');
  });

  it('marks the trigger expanded state via aria-expanded', async () => {
    const user = userEvent.setup();
    renderSelect();
    const trigger = screen.getByRole('combobox', { name: 'Visibility' });

    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await user.click(trigger);
    await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'true'));
  });

  it('closes on Escape and returns focus to the trigger', async () => {
    const user = userEvent.setup();
    renderSelect();
    const trigger = screen.getByRole('combobox', { name: 'Visibility' });

    await user.click(trigger);
    expect(await screen.findByRole('listbox')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument());
    expect(trigger).toHaveFocus();
  });

  it('keeps the listbox open and accumulates values when multiple', async () => {
    const user = userEvent.setup();
    function MultiSelect() {
      const [value, setValue] = useState<string[]>([]);
      return (
        <div>
          <span data-testid="count">{value.length}</span>
          <Select multiple value={value} onValueChange={setValue}>
            <SelectTrigger aria-label="Roles">
              <SelectValue placeholder="Pick roles" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="admin">Admin</SelectItem>
              <SelectItem value="editor">Editor</SelectItem>
            </SelectContent>
          </Select>
        </div>
      );
    }
    render(<MultiSelect />);

    await user.click(screen.getByRole('combobox', { name: 'Roles' }));
    await user.click(await screen.findByRole('option', { name: 'Admin' }));
    await user.click(await screen.findByRole('option', { name: 'Editor' }));

    // Multi-select keeps the popup open so selections accumulate.
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    expect(screen.getByTestId('count')).toHaveTextContent('2');
  });

  it('does not fire the handler for a disabled option', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <Select onValueChange={onValueChange}>
        <SelectTrigger aria-label="Plan">
          <SelectValue placeholder="Pick" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="free" disabled>
            Free
          </SelectItem>
          <SelectItem value="pro">Pro</SelectItem>
        </SelectContent>
      </Select>,
    );

    await user.click(screen.getByRole('combobox', { name: 'Plan' }));
    await user.click(await screen.findByRole('option', { name: 'Free' }));

    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('renders a group with an accessible label', async () => {
    const user = userEvent.setup();
    render(
      <Select>
        <SelectTrigger aria-label="Fruit">
          <SelectValue placeholder="Pick" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectLabel>Citrus</SelectLabel>
            <SelectItem value="orange">Orange</SelectItem>
          </SelectGroup>
        </SelectContent>
      </Select>,
    );

    await user.click(screen.getByRole('combobox', { name: 'Fruit' }));
    expect(await screen.findByRole('group', { name: 'Citrus' })).toBeInTheDocument();
  });

  it('tags the content surface and trigger via data-pharos-slot', async () => {
    const user = userEvent.setup();
    renderSelect();

    const trigger = screen.getByRole('combobox', { name: 'Visibility' });
    expect(trigger).toHaveAttribute('data-pharos-slot', 'select-trigger');

    await user.click(trigger);
    // role="listbox" sits on Base UI's inner List; the Popup surface that
    // carries the Pharos chrome is tagged on its own element.
    await screen.findByRole('listbox');
    expect(document.querySelector('[data-pharos-slot="select-content"]')).toBeInTheDocument();
  });

  it('conveys error state through aria-invalid on the trigger', () => {
    render(
      <Select>
        <SelectTrigger aria-label="Visibility" aria-invalid>
          <SelectValue placeholder="Select" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="a">A</SelectItem>
        </SelectContent>
      </Select>,
    );
    expect(screen.getByRole('combobox', { name: 'Visibility' })).toHaveAttribute(
      'aria-invalid',
      'true',
    );
  });

  it('renders a group separator as decorative (aria-hidden, not a listbox child)', async () => {
    const user = userEvent.setup();
    render(
      <Select>
        <SelectTrigger aria-label="Fruit">
          <SelectValue placeholder="Pick" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectLabel>Citrus</SelectLabel>
            <SelectItem value="orange">Orange</SelectItem>
          </SelectGroup>
          <SelectSeparator />
          <SelectGroup>
            <SelectLabel>Berries</SelectLabel>
            <SelectItem value="strawberry">Strawberry</SelectItem>
          </SelectGroup>
        </SelectContent>
      </Select>,
    );

    await user.click(screen.getByRole('combobox', { name: 'Fruit' }));
    const listbox = await screen.findByRole('listbox');

    // A `separator` is not a permitted child of the `listbox` role (only
    // `option` / `group`), so the divider must stay out of the a11y tree —
    // otherwise axe's aria-required-children fails (critical). The grouping
    // semantics live on SelectGroup/SelectLabel, not on the divider.
    const separator = document.querySelector('[data-pharos-slot="select-separator"]');
    expect(separator).not.toBeNull();
    expect(separator).toHaveAttribute('aria-hidden', 'true');
    expect(separator).toHaveAttribute('role', 'none');
    expect(within(listbox).queryByRole('separator')).toBeNull();
  });
});

// Safari, as the options scroll under a mouse that stays still, sends a
// made-up `mousemove` to whatever is now under it, at the same place as the
// last one and with no movement. The option the arrow keys reached keeps the
// highlight and the focus; only a real move of the mouse takes them (ARIA APG
// listbox). The real scroll and Safari's event need a browser:
// examples/saas-demo's e2e/low-window-listbox.spec.ts drives them in every
// profile.
describe('Select with the mouse resting over the listbox', () => {
  function renderOptions(onMouseMove?: () => void) {
    render(
      <Select>
        <SelectTrigger aria-label="Visibility">
          <SelectValue placeholder="Select visibility" />
        </SelectTrigger>
        <SelectContent>
          {['Private', 'Organization', 'Team', 'Public'].map(function visibilityOption(name) {
            return (
              <SelectItem key={name} value={name} onMouseMove={onMouseMove}>
                {name}
              </SelectItem>
            );
          })}
        </SelectContent>
      </Select>,
    );
  }

  function option(name: string) {
    return screen.getByRole('option', { name });
  }

  async function openWithTheKeyboard(user: ReturnType<typeof userEvent.setup>) {
    screen.getByRole('combobox', { name: 'Visibility' }).focus();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(option('Private')).toHaveFocus());
  }

  /** A `mousemove` at the place given, with the movement the browser reports. */
  function moveTo(element: Element, clientX: number, clientY: number, movement = 0) {
    const event = createEvent.mouseMove(element, { clientX, clientY });
    Object.defineProperty(event, 'movementX', { value: movement });
    Object.defineProperty(event, 'movementY', { value: movement });
    fireEvent(element, event);
  }

  it('keeps the option the arrows reached when a move comes where the mouse already was', async () => {
    const user = userEvent.setup();
    renderOptions();
    await openWithTheKeyboard(user);

    moveTo(option('Organization'), 40, 60, 3);
    await waitFor(() => expect(option('Organization')).toHaveFocus());
    await user.keyboard('{ArrowDown}{ArrowDown}');
    await waitFor(() => expect(option('Public')).toHaveFocus());

    fireEvent.scroll(screen.getByRole('listbox'));
    moveTo(option('Team'), 40, 60);
    expect(option('Public')).toHaveFocus();
    expect(option('Public')).toHaveAttribute('data-highlighted');
  });

  it('moves the highlight to the option under the mouse when the mouse really moves', async () => {
    const user = userEvent.setup();
    renderOptions();
    await openWithTheKeyboard(user);

    moveTo(option('Organization'), 40, 60, 3);
    await user.keyboard('{ArrowDown}{ArrowDown}');
    await waitFor(() => expect(option('Public')).toHaveFocus());

    moveTo(option('Team'), 40, 61, 1);
    await waitFor(() => expect(option('Team')).toHaveFocus());
  });

  it('keeps the option when the options scrolled under a mouse the listbox never saw move', async () => {
    const user = userEvent.setup();
    renderOptions();
    await openWithTheKeyboard(user);
    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}');
    await waitFor(() => expect(option('Public')).toHaveFocus());

    fireEvent.scroll(screen.getByRole('listbox'));
    moveTo(option('Organization'), 40, 60);
    expect(option('Public')).toHaveFocus();
  });

  // A busy Safari can send its made-up move before the frame that carries the
  // `scroll` event of the scroll that brought it.
  it('keeps the option when the options scrolled under a mouse the listbox never saw move, before the scroll event', async () => {
    const user = userEvent.setup();
    renderOptions();
    await openWithTheKeyboard(user);
    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}');
    await waitFor(() => expect(option('Public')).toHaveFocus());

    screen.getByRole('listbox').scrollTop = 40;
    moveTo(option('Organization'), 40, 60);
    expect(option('Public')).toHaveFocus();
  });

  it('takes a first move with movement as real, even after the page scrolled', async () => {
    const user = userEvent.setup();
    renderOptions();
    await openWithTheKeyboard(user);
    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}');
    await waitFor(() => expect(option('Public')).toHaveFocus());

    fireEvent.scroll(document);
    moveTo(option('Organization'), 40, 60, 5);
    await waitFor(() => expect(option('Organization')).toHaveFocus());
  });

  it('still hands the consumer its ref to the listbox panel', async () => {
    const user = userEvent.setup();
    const panelRef = createRef<HTMLDivElement>();
    render(
      <Select>
        <SelectTrigger aria-label="Visibility">
          <SelectValue placeholder="Select visibility" />
        </SelectTrigger>
        <SelectContent ref={panelRef}>
          <SelectItem value="Private">Private</SelectItem>
        </SelectContent>
      </Select>,
    );
    await openWithTheKeyboard(user);
    expect(panelRef.current).not.toBeNull();
    expect(panelRef.current).toHaveAttribute('data-pharos-slot', 'select-content');
    expect(panelRef.current).toContainElement(option('Private'));
  });

  it('still hands every move to the option’s own onMouseMove', async () => {
    const user = userEvent.setup();
    const onMouseMove = vi.fn();
    renderOptions(onMouseMove);
    await openWithTheKeyboard(user);

    moveTo(option('Organization'), 40, 60, 3);
    moveTo(option('Team'), 40, 60);
    expect(onMouseMove).toHaveBeenCalledTimes(2);
  });
});
