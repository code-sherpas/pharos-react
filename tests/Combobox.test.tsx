import { describe, it, expect, vi } from 'vitest';
import { createEvent, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, useRef, useState } from 'react';
import {
  Combobox,
  ComboboxControl,
  ComboboxChips,
  ComboboxInput,
  ComboboxTrigger,
  ComboboxChip,
  ComboboxChipRemove,
  ComboboxContent,
  ComboboxList,
  ComboboxItem,
  ComboboxEmpty,
} from '../src/components/Combobox';

const FRUITS = ['Apple', 'Apricot', 'Banana', 'Cherry'];

/**
 * A minimal single-select combobox: a filtering input and a list of fruits.
 * Asserts the APG **combobox** contract — an `<input role="combobox">` that
 * filters a popup listbox.
 */
function renderCombobox(props: { onValueChange?: (v: string | null) => void } = {}) {
  return render(
    <Combobox items={FRUITS} onValueChange={props.onValueChange}>
      <ComboboxControl>
        <ComboboxInput placeholder="Search fruit…" aria-label="Fruit" />
        <ComboboxTrigger aria-label="Open" />
      </ComboboxControl>
      <ComboboxContent>
        <ComboboxEmpty>No fruit found</ComboboxEmpty>
        <ComboboxList>
          {(item: string) => (
            <ComboboxItem key={item} value={item}>
              {item}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>,
  );
}

describe('Combobox', () => {
  it('renders the input with the combobox role and keeps the popup closed initially', () => {
    renderCombobox();
    expect(screen.getByRole('combobox', { name: 'Fruit' })).toBeInTheDocument();
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('opens on focus/click and lists the options', async () => {
    const user = userEvent.setup();
    renderCombobox();

    await user.click(screen.getByRole('combobox', { name: 'Fruit' }));

    expect(await screen.findByRole('listbox')).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Apple' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Banana' })).toBeInTheDocument();
    // Combobox, not a menu.
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('filters the options as the user types', async () => {
    const user = userEvent.setup();
    renderCombobox();

    const input = screen.getByRole('combobox', { name: 'Fruit' });
    await user.click(input);
    await user.type(input, 'Ap');

    // "Apple" and "Apricot" match "Ap"; "Banana" / "Cherry" are filtered out.
    await waitFor(() => {
      expect(screen.getByRole('option', { name: 'Apple' })).toBeInTheDocument();
      expect(screen.getByRole('option', { name: 'Apricot' })).toBeInTheDocument();
      expect(screen.queryByRole('option', { name: 'Banana' })).not.toBeInTheDocument();
    });
  });

  it('shows the empty state when nothing matches', async () => {
    const user = userEvent.setup();
    renderCombobox();

    const input = screen.getByRole('combobox', { name: 'Fruit' });
    await user.click(input);
    await user.type(input, 'zzz');

    expect(await screen.findByText('No fruit found')).toBeInTheDocument();
    expect(screen.queryByRole('option')).not.toBeInTheDocument();
  });

  it('fires onValueChange when an option is picked', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    renderCombobox({ onValueChange });

    await user.click(screen.getByRole('combobox', { name: 'Fruit' }));
    await user.click(await screen.findByRole('option', { name: 'Cherry' }));

    expect(onValueChange).toHaveBeenCalledWith('Cherry', expect.anything());
  });

  it('marks the input expanded state via aria-expanded', async () => {
    const user = userEvent.setup();
    renderCombobox();
    const input = screen.getByRole('combobox', { name: 'Fruit' });

    expect(input).toHaveAttribute('aria-expanded', 'false');
    await user.click(input);
    await waitFor(() => expect(input).toHaveAttribute('aria-expanded', 'true'));
  });

  it('supports multi-select with removable chips', async () => {
    const user = userEvent.setup();
    function MultiCombobox() {
      const [value, setValue] = useState<string[]>([]);
      return (
        <div>
          <span data-testid="count">{value.length}</span>
          <Combobox multiple items={FRUITS} value={value} onValueChange={setValue}>
            <ComboboxChips>
              {value.map((v) => (
                <ComboboxChip key={v}>
                  {v}
                  <ComboboxChipRemove />
                </ComboboxChip>
              ))}
              <ComboboxInput inset placeholder="Add fruit…" aria-label="Fruits" />
            </ComboboxChips>
            <ComboboxContent>
              <ComboboxList>
                {(item: string) => (
                  <ComboboxItem key={item} value={item}>
                    {item}
                  </ComboboxItem>
                )}
              </ComboboxList>
            </ComboboxContent>
          </Combobox>
        </div>
      );
    }
    render(<MultiCombobox />);

    await user.click(screen.getByRole('combobox', { name: 'Fruits' }));
    await user.click(await screen.findByRole('option', { name: 'Apple' }));
    await user.click(await screen.findByRole('option', { name: 'Banana' }));

    expect(screen.getByTestId('count')).toHaveTextContent('2');
    // Each selection renders a chip with a remove affordance.
    expect(screen.getAllByRole('button', { name: 'Remove' })).toHaveLength(2);

    // Removing a chip drops the value.
    await user.click(screen.getAllByRole('button', { name: 'Remove' })[0]);
    await waitFor(() => expect(screen.getByTestId('count')).toHaveTextContent('1'));
  });

  it('anchors the multi-select popup to the chips control box, not the input', async () => {
    // Regression guard for the panel-width fix: the floating listbox must be
    // positioned against the bordered chips box (full control width) rather
    // than the input that floats after the chips. We assert the wiring that
    // makes that possible — `ComboboxChips` forwarding its DOM node — since
    // jsdom does not compute the resulting layout width.
    const user = userEvent.setup();
    function MultiCombobox() {
      const chipsRef = useRef<HTMLDivElement>(null);
      return (
        <Combobox multiple items={FRUITS} defaultValue={['Apple']}>
          <ComboboxChips ref={chipsRef} data-testid="chips-box">
            <ComboboxChip>
              Apple
              <ComboboxChipRemove />
            </ComboboxChip>
            <ComboboxInput inset aria-label="Fruits" />
          </ComboboxChips>
          <ComboboxContent>
            <ComboboxList>
              {(item: string) => (
                <ComboboxItem key={item} value={item}>
                  {item}
                </ComboboxItem>
              )}
            </ComboboxList>
          </ComboboxContent>
          <button
            type="button"
            onClick={() => {
              // Surface the forwarded ref's target for the assertion below.
              chipsRef.current?.setAttribute('data-ref-attached', 'true');
            }}
          >
            probe
          </button>
        </Combobox>
      );
    }
    render(<MultiCombobox />);

    // The consumer's forwarded ref still resolves to the chips box (the slot
    // Pharos publishes as the popup anchor) — the merge with the internal
    // anchor ref must not drop it.
    await user.click(screen.getByRole('button', { name: 'probe' }));
    const chipsBox = screen.getByTestId('chips-box');
    expect(chipsBox).toHaveAttribute('data-pharos-slot', 'combobox-chips');
    expect(chipsBox).toHaveAttribute('data-ref-attached', 'true');
  });

  it('tags the input and content via data-pharos-slot', async () => {
    const user = userEvent.setup();
    renderCombobox();

    const input = screen.getByRole('combobox', { name: 'Fruit' });
    expect(input).toHaveAttribute('data-pharos-slot', 'combobox-input');

    await user.click(input);
    await screen.findByRole('listbox');
    expect(document.querySelector('[data-pharos-slot="combobox-content"]')).toBeInTheDocument();
  });
});

// Safari, as the results scroll under a mouse that stays still, sends a
// made-up `mousemove` to whatever is now under it, at the same place as the
// last one and with no movement. The result the arrow keys reached keeps the
// highlight; only a real move of the mouse takes it (ARIA APG combobox). The
// real scroll and Safari's event need a browser: examples/saas-demo's
// e2e/low-window-listbox.spec.ts drives them in every profile.
describe('Combobox with the mouse resting over the list', () => {
  function renderResults(onMouseMove?: () => void) {
    render(
      <Combobox items={FRUITS}>
        <ComboboxControl>
          <ComboboxInput aria-label="Fruit" />
        </ComboboxControl>
        <ComboboxContent>
          <ComboboxList>
            {(item: string) => (
              <ComboboxItem key={item} value={item} onMouseMove={onMouseMove}>
                {item}
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>,
    );
  }

  function result(name: string) {
    return screen.getByRole('option', { name });
  }

  async function openWithTheKeyboard(user: ReturnType<typeof userEvent.setup>) {
    screen.getByRole('combobox', { name: 'Fruit' }).focus();
    await user.keyboard('{ArrowDown}');
    await waitFor(() => expect(result('Apple')).toHaveAttribute('data-highlighted'));
  }

  /** A `mousemove` at the place given, with the movement the browser reports. */
  function moveTo(element: Element, clientX: number, clientY: number, movement = 0) {
    const event = createEvent.mouseMove(element, { clientX, clientY });
    Object.defineProperty(event, 'movementX', { value: movement });
    Object.defineProperty(event, 'movementY', { value: movement });
    fireEvent(element, event);
  }

  it('keeps the result the arrows reached when a move comes where the mouse already was', async () => {
    const user = userEvent.setup();
    renderResults();
    await openWithTheKeyboard(user);

    moveTo(result('Apricot'), 40, 60, 3);
    await waitFor(() => expect(result('Apricot')).toHaveAttribute('data-highlighted'));
    await user.keyboard('{ArrowDown}{ArrowDown}');
    await waitFor(() => expect(result('Cherry')).toHaveAttribute('data-highlighted'));

    fireEvent.scroll(screen.getByRole('listbox'));
    moveTo(result('Banana'), 40, 60);
    expect(result('Cherry')).toHaveAttribute('data-highlighted');
    expect(screen.getByRole('combobox', { name: 'Fruit' })).toHaveFocus();
  });

  it('moves the highlight to the result under the mouse when the mouse really moves', async () => {
    const user = userEvent.setup();
    renderResults();
    await openWithTheKeyboard(user);

    moveTo(result('Apricot'), 40, 60, 3);
    await user.keyboard('{ArrowDown}{ArrowDown}');
    await waitFor(() => expect(result('Cherry')).toHaveAttribute('data-highlighted'));

    moveTo(result('Banana'), 40, 61, 1);
    await waitFor(() => expect(result('Banana')).toHaveAttribute('data-highlighted'));
  });

  it('keeps the result when the list scrolled under a mouse it never saw move', async () => {
    const user = userEvent.setup();
    renderResults();
    await openWithTheKeyboard(user);
    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}');
    await waitFor(() => expect(result('Cherry')).toHaveAttribute('data-highlighted'));

    fireEvent.scroll(screen.getByRole('listbox'));
    moveTo(result('Apricot'), 40, 60);
    expect(result('Cherry')).toHaveAttribute('data-highlighted');
  });

  // A busy Safari can send its made-up move before the frame that carries the
  // `scroll` event of the scroll that brought it.
  it('keeps the result when the list scrolled under a mouse it never saw move, before the scroll event', async () => {
    const user = userEvent.setup();
    renderResults();
    await openWithTheKeyboard(user);
    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}');
    await waitFor(() => expect(result('Cherry')).toHaveAttribute('data-highlighted'));

    screen.getByRole('listbox').scrollTop = 40;
    moveTo(result('Apricot'), 40, 60);
    expect(result('Cherry')).toHaveAttribute('data-highlighted');
  });

  it('takes a first move with movement as real, even after the page scrolled', async () => {
    const user = userEvent.setup();
    renderResults();
    await openWithTheKeyboard(user);
    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}');
    await waitFor(() => expect(result('Cherry')).toHaveAttribute('data-highlighted'));

    fireEvent.scroll(document);
    moveTo(result('Apricot'), 40, 60, 5);
    await waitFor(() => expect(result('Apricot')).toHaveAttribute('data-highlighted'));
  });

  it('still hands the consumer its ref to the list panel', async () => {
    const user = userEvent.setup();
    const panelRef = createRef<HTMLDivElement>();
    render(
      <Combobox items={FRUITS}>
        <ComboboxControl>
          <ComboboxInput aria-label="Fruit" />
        </ComboboxControl>
        <ComboboxContent ref={panelRef}>
          <ComboboxList>
            {(item: string) => (
              <ComboboxItem key={item} value={item}>
                {item}
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>,
    );
    await openWithTheKeyboard(user);
    expect(panelRef.current).not.toBeNull();
    expect(panelRef.current).toHaveAttribute('data-pharos-slot', 'combobox-content');
    expect(panelRef.current).toContainElement(result('Apple'));
  });

  it('still hands every move to the result’s own onMouseMove', async () => {
    const user = userEvent.setup();
    const onMouseMove = vi.fn();
    renderResults(onMouseMove);
    await openWithTheKeyboard(user);

    moveTo(result('Apricot'), 40, 60, 3);
    moveTo(result('Banana'), 40, 60);
    expect(onMouseMove).toHaveBeenCalledTimes(2);
  });
});
