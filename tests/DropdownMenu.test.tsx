import { describe, it, expect, vi } from 'vitest';
import { createEvent, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
  DropdownMenuGroup,
} from '../src/components/DropdownMenu';

/**
 * A minimal menu reused across tests: a trigger plus two safe actions
 * and one destructive action separated from them.
 */
function renderMenu(props: {
  onRename?: () => void;
  onDelete?: () => void;
  deleteDisabled?: boolean;
}) {
  return render(
    <DropdownMenu>
      <DropdownMenuTrigger>Options</DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem onClick={props.onRename}>Rename</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          disabled={props.deleteDisabled}
          onClick={props.onDelete}
        >
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>,
  );
}

describe('DropdownMenu', () => {
  it('renders the trigger as a button and keeps the menu closed initially', () => {
    renderMenu({});
    expect(screen.getByRole('button', { name: 'Options' })).toBeInTheDocument();
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('opens the menu on trigger click and exposes menu/menuitem roles', async () => {
    const user = userEvent.setup();
    renderMenu({});

    await user.click(screen.getByRole('button', { name: 'Options' }));

    expect(await screen.findByRole('menu')).toBeInTheDocument();
    // The menu-button ARIA contract: items carry role="menuitem".
    expect(screen.getByRole('menuitem', { name: 'Rename' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Delete' })).toBeInTheDocument();
  });

  it('marks the trigger expanded state via aria-expanded', async () => {
    const user = userEvent.setup();
    renderMenu({});
    const trigger = screen.getByRole('button', { name: 'Options' });

    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await user.click(trigger);
    await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'true'));
  });

  it('fires the item handler and closes the menu on selection', async () => {
    const user = userEvent.setup();
    const onRename = vi.fn();
    renderMenu({ onRename });

    await user.click(screen.getByRole('button', { name: 'Options' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Rename' }));

    expect(onRename).toHaveBeenCalledTimes(1);
    // closeOnClick defaults to true — the menu is gone after selecting.
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('closes on Escape and returns focus to the trigger', async () => {
    const user = userEvent.setup();
    renderMenu({});
    const trigger = screen.getByRole('button', { name: 'Options' });

    await user.click(trigger);
    expect(await screen.findByRole('menu')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('does not fire the handler for a disabled item', async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn();
    renderMenu({ onDelete, deleteDisabled: true });

    await user.click(screen.getByRole('button', { name: 'Options' }));
    const deleteItem = await screen.findByRole('menuitem', { name: 'Delete' });
    await user.click(deleteItem);

    expect(onDelete).not.toHaveBeenCalled();
  });

  it('tags the destructive item via data-pharos-variant', async () => {
    const user = userEvent.setup();
    renderMenu({});

    await user.click(screen.getByRole('button', { name: 'Options' }));

    expect(await screen.findByRole('menuitem', { name: 'Rename' })).toHaveAttribute(
      'data-pharos-variant',
      'default',
    );
    expect(screen.getByRole('menuitem', { name: 'Delete' })).toHaveAttribute(
      'data-pharos-variant',
      'destructive',
    );
  });

  it('composes the trigger as a custom element via render', async () => {
    const user = userEvent.setup();
    render(
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<button type="button" data-testid="kebab" aria-label="Row options" />}
        />
        <DropdownMenuContent>
          <DropdownMenuItem>Edit</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );

    const trigger = screen.getByTestId('kebab');
    expect(trigger).toHaveAttribute('aria-label', 'Row options');
    await user.click(trigger);
    expect(await screen.findByRole('menuitem', { name: 'Edit' })).toBeInTheDocument();
  });

  it('still hands the consumer its ref to the menu', async () => {
    const user = userEvent.setup();
    const menuRef = createRef<HTMLDivElement>();
    render(
      <DropdownMenu>
        <DropdownMenuTrigger>Actions</DropdownMenuTrigger>
        <DropdownMenuContent ref={menuRef}>
          <DropdownMenuItem>Edit</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    await user.click(screen.getByRole('button', { name: 'Actions' }));
    const menu = await screen.findByRole('menu');
    expect(menuRef.current).toBe(menu);
  });

  it('renders a group with an accessible label', async () => {
    const user = userEvent.setup();
    render(
      <DropdownMenu>
        <DropdownMenuTrigger>Account</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuGroup>
            <DropdownMenuLabel>Session</DropdownMenuLabel>
            <DropdownMenuItem>Log out</DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>,
    );

    await user.click(screen.getByRole('button', { name: 'Account' }));
    expect(await screen.findByRole('group', { name: 'Session' })).toBeInTheDocument();
  });

  // Layout — the menu no taller than the window, scrolling its options — needs
  // a real browser: the LowWindow story and examples/saas-demo's
  // e2e/low-window.spec.ts cover it. What jsdom can pin is the keyboard half:
  // in a menu longer than any window, the arrow keys still reach the last option.
  it('reaches the last option of a long menu with the arrow keys', async () => {
    const user = userEvent.setup();
    const projects = Array.from({ length: 40 }, function projectName(_, index) {
      return `Project ${index + 1}`;
    });
    render(
      <DropdownMenu>
        <DropdownMenuTrigger>Move to project</DropdownMenuTrigger>
        <DropdownMenuContent>
          {projects.map(function projectItem(project) {
            return <DropdownMenuItem key={project}>{project}</DropdownMenuItem>;
          })}
        </DropdownMenuContent>
      </DropdownMenu>,
    );

    screen.getByRole('button', { name: 'Move to project' }).focus();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Project 1' })).toHaveFocus());

    await user.keyboard('{ArrowUp}');
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Project 40' })).toHaveFocus());
  });

  // Safari, as the content scrolls under a mouse that stays still, sends a
  // made-up `mousemove` to whatever is now under it, at the same place as the
  // last one. The option the arrow keys reached keeps the highlight; only a
  // real move of the mouse takes it (ARIA APG menu). The real scroll and
  // Safari's event need a browser: examples/saas-demo's e2e/low-window.spec.ts
  // drives them in every profile.
  describe('with the mouse resting over the menu', () => {
    function renderLongMenu(onMouseMove?: () => void, modal?: boolean) {
      render(
        <DropdownMenu modal={modal}>
          <DropdownMenuTrigger>Workspace</DropdownMenuTrigger>
          <DropdownMenuContent>
            {['Alpha', 'Beta', 'Gamma', 'Delta'].map(function workspaceItem(name) {
              return (
                <DropdownMenuItem key={name} onMouseMove={onMouseMove}>
                  {name}
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuContent>
        </DropdownMenu>,
      );
    }

    async function openWithTheKeyboard(user: ReturnType<typeof userEvent.setup>) {
      screen.getByRole('button', { name: 'Workspace' }).focus();
      await user.keyboard('{Enter}');
      await waitFor(() => expect(item('Alpha')).toHaveFocus());
    }

    function item(name: string) {
      return screen.getByRole('menuitem', { name });
    }

    it('keeps the option the arrows reached when a move comes where the mouse already was', async () => {
      const user = userEvent.setup();
      renderLongMenu();
      await openWithTheKeyboard(user);

      fireEvent.mouseMove(item('Beta'), { clientX: 40, clientY: 60 });
      await waitFor(() => expect(item('Beta')).toHaveFocus());
      await user.keyboard('{ArrowDown}{ArrowDown}');
      await waitFor(() => expect(item('Delta')).toHaveFocus());

      fireEvent.scroll(screen.getByRole('menu'));
      fireEvent.mouseMove(item('Gamma'), { clientX: 40, clientY: 60 });
      expect(item('Delta')).toHaveFocus();
    });

    it('moves the highlight to the option under the mouse when the mouse really moves', async () => {
      const user = userEvent.setup();
      renderLongMenu();
      await openWithTheKeyboard(user);

      fireEvent.mouseMove(item('Beta'), { clientX: 40, clientY: 60 });
      await user.keyboard('{ArrowDown}{ArrowDown}');
      await waitFor(() => expect(item('Delta')).toHaveFocus());

      fireEvent.mouseMove(item('Gamma'), { clientX: 40, clientY: 61 });
      await waitFor(() => expect(item('Gamma')).toHaveFocus());
    });

    it('keeps the option when the content scrolled under a mouse the menu never saw move', async () => {
      const user = userEvent.setup();
      renderLongMenu();
      await openWithTheKeyboard(user);
      await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}');
      await waitFor(() => expect(item('Delta')).toHaveFocus());

      fireEvent.scroll(screen.getByRole('menu'));
      fireEvent.mouseMove(item('Beta'), { clientX: 40, clientY: 60 });
      expect(item('Delta')).toHaveFocus();

      // That move gave the mouse's place: the next one, somewhere else, is real.
      fireEvent.mouseMove(item('Beta'), { clientX: 40, clientY: 64 });
      await waitFor(() => expect(item('Beta')).toHaveFocus());
    });

    // A busy Safari can send its made-up move before the frame that carries
    // the `scroll` event of the scroll that brought it.
    it('keeps the option when the content scrolled under a mouse the menu never saw move, before the scroll event', async () => {
      const user = userEvent.setup();
      renderLongMenu();
      await openWithTheKeyboard(user);
      await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}');
      await waitFor(() => expect(item('Delta')).toHaveFocus());

      screen.getByRole('menu').scrollTop = 40;
      fireEvent.mouseMove(item('Beta'), { clientX: 40, clientY: 60 });
      expect(item('Delta')).toHaveFocus();
    });

    it('takes a first move with movement as real, even after the page scrolled', async () => {
      const user = userEvent.setup();
      renderLongMenu();
      await openWithTheKeyboard(user);
      await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}');
      await waitFor(() => expect(item('Delta')).toHaveFocus());

      // Opening a menu can scroll the page; Chrome's and Firefox's first real
      // move over it reports its movement, and must still highlight.
      fireEvent.scroll(document);
      const move = createEvent.mouseMove(item('Beta'), { clientX: 40, clientY: 60 });
      Object.defineProperty(move, 'movementX', { value: 5 });
      Object.defineProperty(move, 'movementY', { value: 5 });
      fireEvent(item('Beta'), move);
      await waitFor(() => expect(item('Beta')).toHaveFocus());
    });

    it('takes a first move as real when only something beside the menu scrolled', async () => {
      const user = userEvent.setup();
      renderLongMenu();
      await openWithTheKeyboard(user);
      await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}');
      await waitFor(() => expect(item('Delta')).toHaveFocus());

      const elsewhere = document.body.appendChild(document.createElement('div'));
      try {
        fireEvent.scroll(elsewhere);
        fireEvent.mouseMove(item('Beta'), { clientX: 40, clientY: 60 });
        await waitFor(() => expect(item('Beta')).toHaveFocus());
      } finally {
        elsewhere.remove();
      }
    });

    it('follows the mouse only while the menu is open', async () => {
      const user = userEvent.setup();
      const addListener = vi.spyOn(document, 'addEventListener');
      const removeListener = vi.spyOn(document, 'removeEventListener');
      function mouseMoveListeners(spy: typeof addListener) {
        // Pharos's guard listens in the capture phase, ahead of React's own.
        return spy.mock.calls.filter(function isCaptureMouseMove([type, , options]) {
          return type === 'mousemove' && options === true;
        }).length;
      }
      try {
        renderLongMenu();
        expect(mouseMoveListeners(addListener)).toBe(0);

        await openWithTheKeyboard(user);
        expect(mouseMoveListeners(addListener)).toBe(1);

        await user.keyboard('{Escape}');
        await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
        expect(mouseMoveListeners(removeListener)).toBe(1);
      } finally {
        addListener.mockRestore();
        removeListener.mockRestore();
      }
    });

    // A scroll counts from where things were as the menu opened: a page
    // scrolled before is no reason to doubt the mouse's first move. (A modal
    // menu's scroll lock moves the page's scroll as it opens, which counts.)
    it('highlights the option under the mouse on its first move when the page had scrolled before the menu opened', async () => {
      const user = userEvent.setup();
      document.documentElement.scrollTop = 120;
      try {
        renderLongMenu(undefined, false);
        await openWithTheKeyboard(user);

        fireEvent.mouseMove(item('Gamma'), { clientX: 40, clientY: 60 });
        await waitFor(() => expect(item('Gamma')).toHaveFocus());
      } finally {
        document.documentElement.scrollTop = 0;
      }
    });

    it('highlights the option under the mouse on its first move when nothing scrolled', async () => {
      const user = userEvent.setup();
      renderLongMenu();
      await openWithTheKeyboard(user);

      fireEvent.mouseMove(item('Gamma'), { clientX: 40, clientY: 60 });
      await waitFor(() => expect(item('Gamma')).toHaveFocus());
    });

    it('still hands every move to the item’s own onMouseMove', async () => {
      const user = userEvent.setup();
      const onMouseMove = vi.fn();
      renderLongMenu(onMouseMove);
      await openWithTheKeyboard(user);

      fireEvent.mouseMove(item('Beta'), { clientX: 40, clientY: 60 });
      fireEvent.mouseMove(item('Gamma'), { clientX: 40, clientY: 60 });
      expect(onMouseMove).toHaveBeenCalledTimes(2);
    });
  });
});
