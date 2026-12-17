import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { usePinnedEdges } from '../src/lib/usePinnedEdges';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogFooter,
  AlertDialogCancel,
} from '../src/components/AlertDialog';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose,
} from '../src/components/Dialog';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetFooter,
  SheetClose,
} from '../src/components/Sheet';
import {
  SidePanel,
  SidePanelContent,
  SidePanelHeader,
  SidePanelTitle,
  SidePanelFooter,
  SidePanelClose,
} from '../src/components/SidePanel';

// jsdom lays nothing out and has no ResizeObserver. These tests give the
// panel the sizes a browser would measure — how tall its header, footer,
// content and visible part are — and check what Dialog, AlertDialog, Sheet
// and SidePanel, in its modal and its inline form, make of them: the pinned
// edges' sizes for the scroll padding, whether the body
// scrolls, and whether the edges stay pinned. The real layout is covered in
// a browser by the stories' play functions and the consumer harness
// (examples/saas-demo/e2e/low-window-dialogs.spec.ts,
// low-window-sheets.spec.ts and low-window-side-panel.spec.ts).
interface Layout {
  header: number;
  footer: number;
  /** Height of everything inside the panel. */
  content: number;
  /** Height the panel shows. */
  panel: number;
  /** How far the panel is scrolled: 0 unless a test scrolls it. */
  scrolled?: number;
}

let layout: Layout = { header: 0, footer: 0, content: 0, panel: 0 };

function slotOf(element: HTMLElement): string {
  return element.getAttribute('data-pharos-slot') ?? '';
}

const PANEL_SLOTS = new Set([
  'dialog-content',
  'alert-dialog-content',
  'sheet-content',
  'side-panel-content',
  // The inline SidePanel scrolls in its body, not in the <aside>.
  'side-panel-body',
]);

function isPanel(element: HTMLElement): boolean {
  return PANEL_SLOTS.has(slotOf(element));
}

/** jsdom has no `matchMedia`: a viewport below or above SidePanel's breakpoint. */
function viewport(wide: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn(function matchMedia(media: string) {
      return {
        media,
        matches: wide,
        addEventListener() {},
        removeEventListener() {},
      };
    }),
  );
}

/** A ResizeObserver that never reports: the panel measures itself when it opens. */
class SilentResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

const restore: Array<() => void> = [];

function stubGetter(
  name: 'offsetHeight' | 'scrollHeight' | 'clientHeight' | 'scrollTop',
  read: (element: HTMLElement) => number,
  write: (element: HTMLElement, value: number) => void = function ignoreWrite() {},
) {
  const original =
    Object.getOwnPropertyDescriptor(HTMLElement.prototype, name) ??
    Object.getOwnPropertyDescriptor(Element.prototype, name);
  Object.defineProperty(HTMLElement.prototype, name, {
    configurable: true,
    get(this: HTMLElement) {
      return read(this);
    },
    set(this: HTMLElement, value: number) {
      write(this, value);
    },
  });
  restore.push(function restoreGetter() {
    if (original) Object.defineProperty(HTMLElement.prototype, name, original);
    else delete (HTMLElement.prototype as unknown as Record<string, unknown>)[name];
  });
}

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', SilentResizeObserver);
  stubGetter('offsetHeight', function measuredHeight(element) {
    if (slotOf(element).endsWith('-header')) return layout.header;
    if (slotOf(element).endsWith('-footer')) return layout.footer;
    return 0;
  });
  stubGetter('scrollHeight', function contentHeight(element) {
    return isPanel(element) ? layout.content : 0;
  });
  stubGetter('clientHeight', function shownHeight(element) {
    return isPanel(element) ? layout.panel : 0;
  });
  // The panel scrolls where it is told (the hook, or a test as the browser);
  // Base UI's scroll lock writes the page's scrollTop: the layout decides it.
  stubGetter(
    'scrollTop',
    function scrolledBy(element) {
      return isPanel(element) ? (layout.scrolled ?? 0) : 0;
    },
    function scrollTo(element, value) {
      if (isPanel(element)) layout = { ...layout, scrolled: value };
    },
  );
});

/** The person scrolls the panel to `scrolled`. */
function scrollPanel(panel: HTMLElement, scrolled: number) {
  layout = { ...layout, scrolled };
  act(function dispatchScroll() {
    panel.dispatchEvent(new Event('scroll'));
  });
}

function shadowsOf(panel: HTMLElement) {
  return Array.from(panel.children).filter(function isEdgeShadow(child) {
    return child.getAttribute('data-pharos-slot') === 'scroll-edge-shadow';
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  while (restore.length > 0) restore.pop()!();
});

function openDialog() {
  render(
    <Dialog defaultOpen>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New pillar</DialogTitle>
        </DialogHeader>
        <label>
          Name
          <input />
        </label>
        <DialogFooter>
          <DialogClose>Cancel</DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>,
  );
  return screen.findByRole('dialog');
}

function openAlertDialog() {
  render(
    <AlertDialog defaultOpen>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Leave Nimbus?</AlertDialogTitle>
        </AlertDialogHeader>
        <label>
          Also delete my drafts
          <input type="checkbox" />
        </label>
        <AlertDialogFooter>
          <AlertDialogCancel>Stay</AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>,
  );
  return screen.findByRole('alertdialog');
}

type Side = 'top' | 'right' | 'bottom' | 'left';

function openSheet(side: Side) {
  return function openSheetOnSide() {
    render(
      <Sheet defaultOpen>
        <SheetContent side={side}>
          <SheetHeader>
            <SheetTitle>Filters</SheetTitle>
          </SheetHeader>
          <label>
            Owner
            <input />
          </label>
          <SheetFooter>
            <SheetClose>Cancel</SheetClose>
          </SheetFooter>
        </SheetContent>
      </Sheet>,
    );
    return screen.findByRole('dialog');
  };
}

function SidePanelForm() {
  return (
    <SidePanel defaultOpen>
      <SidePanelContent>
        <SidePanelHeader>
          <SidePanelTitle>New action</SidePanelTitle>
        </SidePanelHeader>
        <label>
          Owner
          <input />
        </label>
        <SidePanelFooter>
          <SidePanelClose>Cancel</SidePanelClose>
        </SidePanelFooter>
      </SidePanelContent>
    </SidePanel>
  );
}

function openModalSidePanel() {
  viewport(false);
  render(<SidePanelForm />);
  return screen.findByRole('dialog');
}

/** The inline panel's scrolling body, which carries the pinned-edge state. */
async function openInlineSidePanel() {
  viewport(true);
  render(<SidePanelForm />);
  const aside = await screen.findByRole('complementary', { name: 'New action' });
  return aside.querySelector<HTMLElement>('[data-pharos-slot="side-panel-body"]')!;
}

/**
 * The room the CSS keeps between a focused control and a pinned edge:
 * `--pharos-spacing-4`, 16px (the edge shadow's reach and the focus ring).
 */
const ROOM = 16;

/**
 * Lays out what jsdom cannot: the panel at the top of the window, its
 * scroll-padding as the CSS gives it (each pinned edge plus {@link ROOM}), and
 * `control` `offsetTop` px down its content, `height` tall, moving as the body
 * scrolls.
 */
function placeControl(panel: HTMLElement, control: HTMLElement, offsetTop: number, height: number) {
  panel.style.scrollPaddingTop = `${layout.header + ROOM}px`;
  panel.style.scrollPaddingBottom = `${layout.footer + ROOM}px`;
  panel.getBoundingClientRect = function panelBox() {
    return {
      top: 0,
      bottom: layout.panel,
      left: 0,
      right: 300,
      width: 300,
      height: layout.panel,
    } as DOMRect;
  };
  control.getBoundingClientRect = function controlBox() {
    const top = offsetTop - panel.scrollTop;
    return { top, bottom: top + height, left: 0, right: 100, width: 100, height } as DOMRect;
  };
}

/** The pinned edges change size, as their scrolling look does, and the panel measures them. */
function growEdges(panel: HTMLElement, header: number, footer: number) {
  layout = { ...layout, header, footer };
  panel.style.scrollPaddingTop = `${header + ROOM}px`;
  panel.style.scrollPaddingBottom = `${footer + ROOM}px`;
  panel.appendChild(document.createElement('span'));
}

/**
 * A pointer presses `target`, as a browser dispatches it: `pointerdown`, the
 * focus a press gives (`onPress`, at `mousedown`), `pointerup`, `click`, then
 * what the click does once dispatched (`onClick`: a label focusing its
 * control, a handler moving the focus).
 */
function pressWithAPointer(target: HTMLElement, onPress?: () => void, onClick?: () => void) {
  fireEvent.pointerDown(target);
  onPress?.();
  fireEvent.pointerUp(target);
  fireEvent.click(target);
  onClick?.();
}

/**
 * The browser scrolls `panel` on its own — revealing the focus, say — past
 * any script-facing member of the panel.
 */
function scrollAsTheBrowser(panel: HTMLElement, top: number) {
  Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollTop')!.set!.call(panel, top);
  panel.dispatchEvent(new Event('scroll'));
}

/** A key goes down on the focused element (or the page). */
function keyDown(key: string) {
  fireEvent.keyDown(document.activeElement ?? document.body, { key });
}

/**
 * The panel's opening motion, running: a finite transition whose `finished`
 * settles when the test calls `endMotion`.
 */
function openingMotion() {
  let endMotion = function notStarted() {};
  let cancelMotion = function notStarted() {};
  const finished = new Promise<void>(function untilTheMotionEnds(resolve, reject) {
    endMotion = resolve;
    cancelMotion = function cancel() {
      reject(new DOMException('The motion was cancelled', 'AbortError'));
    };
  });
  const motion = {
    playState: 'running',
    effect: {
      getComputedTiming() {
        return { endTime: 200 };
      },
    },
    finished,
  } as unknown as Animation;
  return {
    motion,
    endMotion() {
      endMotion();
    },
    /** Cancelled or redirected midway: `finished` rejects. */
    cancelMotion() {
      cancelMotion();
    },
  };
}

/**
 * The panel slides into place while `isMoving()` holds, and WebKit reads the
 * running slide afresh at every measure: the panel's box, read first, is 2px
 * lower than it is by the time the control's box is read.
 */
function slideMeasuredAfresh(panel: HTMLElement, isMoving: () => boolean) {
  panel.getBoundingClientRect = function slidingPanelBox() {
    const top = isMoving() ? 2 : 0;
    return {
      top,
      bottom: top + layout.panel,
      left: 0,
      right: 300,
      width: 300,
      height: layout.panel,
    } as DOMRect;
  };
}

/** Two frames and the timers between them: anything the panel would do for a focus is done. */
async function nextFrames() {
  await new Promise(requestAnimationFrame);
  await new Promise(requestAnimationFrame);
  await new Promise(function nextTask(resolve) {
    setTimeout(resolve, 0);
  });
}

describe.each([
  ['Dialog', openDialog],
  ['AlertDialog', openAlertDialog],
  ['Sheet on the top side', openSheet('top')],
  ['Sheet on the right side', openSheet('right')],
  ['Sheet on the bottom side', openSheet('bottom')],
  ['Sheet on the left side', openSheet('left')],
  ['SidePanel in its modal form', openModalSidePanel],
  ['SidePanel in its inline form', openInlineSidePanel],
])('%s with a pinned header and footer', (_name, open) => {
  it('with room to spare, nothing scrolls and it looks as always', async () => {
    layout = { header: 90, footer: 80, content: 300, panel: 300 };
    const panel = await open();
    await waitFor(() => expect(panel.style.getPropertyValue('--pinned-header-size')).toBe('90px'));
    expect(panel).not.toHaveAttribute('data-pharos-scrollable');
    expect(panel).not.toHaveAttribute('data-pharos-unpinned');
  });

  it('in a low window the body scrolls between the pinned edges', async () => {
    // 342 − 90 − 80 = 172px for the body: more than 3rem.
    layout = { header: 90, footer: 80, content: 860, panel: 342 };
    const panel = await open();
    await waitFor(() => expect(panel).toHaveAttribute('data-pharos-scrollable'));
    expect(panel).not.toHaveAttribute('data-pharos-unpinned');
  });

  it('still pins them when exactly 3rem is left for the body', async () => {
    // jsdom's root font size is 16px: 3rem is 48px.
    layout = { header: 90, footer: 80, content: 860, panel: 218 };
    const panel = await open();
    await waitFor(() => expect(panel).toHaveAttribute('data-pharos-scrollable'));
    expect(panel).not.toHaveAttribute('data-pharos-unpinned');
  });

  it('unpins them when they would leave the body less than 3rem, so everything stays reachable', async () => {
    // 208 − 145 − 129 < 0: a long title and wrapped actions at 400 % zoom.
    layout = { header: 145, footer: 129, content: 290, panel: 208 };
    const panel = await open();
    await waitFor(() => expect(panel).toHaveAttribute('data-pharos-unpinned'));
  });

  it('with room to spare, no side has content past what it shows', async () => {
    layout = { header: 90, footer: 80, content: 300, panel: 300 };
    const panel = await open();
    await waitFor(() => expect(panel.style.getPropertyValue('--pinned-header-size')).toBe('90px'));
    expect(panel).not.toHaveAttribute('data-pharos-overflow-top');
    expect(panel).not.toHaveAttribute('data-pharos-overflow-bottom');
  });

  it('says on which side content remains, as the person scrolls', async () => {
    // 860 − 342 = 518px hidden.
    layout = { header: 90, footer: 80, content: 860, panel: 342, scrolled: 0 };
    const panel = await open();
    await waitFor(() => expect(panel).toHaveAttribute('data-pharos-overflow-bottom'));
    expect(panel).not.toHaveAttribute('data-pharos-overflow-top');

    scrollPanel(panel, 200);
    expect(panel).toHaveAttribute('data-pharos-overflow-top');
    expect(panel).toHaveAttribute('data-pharos-overflow-bottom');

    // A fraction of a pixel short of the end (zoom) is the end.
    scrollPanel(panel, 517.5);
    expect(panel).toHaveAttribute('data-pharos-overflow-top');
    expect(panel).not.toHaveAttribute('data-pharos-overflow-bottom');
    // The meaning of data-pharos-scrollable does not change (D11).
    expect(panel).toHaveAttribute('data-pharos-scrollable');
  });

  it('casts its edge shadows from the first and last of its children, hidden from assistive technology', async () => {
    layout = { header: 90, footer: 80, content: 860, panel: 342 };
    const panel = await open();
    const shadows = shadowsOf(panel);
    expect(shadows.map((shadow) => shadow.getAttribute('data-pharos-edge'))).toEqual([
      'top',
      'bottom',
    ]);
    expect(panel.firstElementChild).toBe(shadows[0]);
    expect(panel.lastElementChild).toBe(shadows[1]);
    for (const shadow of shadows) {
      expect(shadow).toHaveAttribute('aria-hidden', 'true');
      // Never `hidden`: a consumer's reset (Tailwind's preflight, Bootstrap's
      // reboot) hides `[hidden]` with !important.
      expect(shadow).not.toHaveAttribute('hidden');
    }
  });

  it('a control that takes the focus lands wholly between the edges, its room above the footer', async () => {
    layout = { header: 90, footer: 80, content: 860, panel: 342 };
    const panel = await open();
    await waitFor(() => expect(panel).toHaveAttribute('data-pharos-scrollable'));
    // The focus starts elsewhere (the field itself, or Cancel): move it away first.
    screen.getByRole('button').focus();
    const control = panel.querySelector('input')!;
    placeControl(panel, control, 600, 20);
    control.focus();
    // 620 − (342 − 80 − 16): its bottom 16px above the footer.
    await waitFor(() => expect(panel.scrollTop).toBe(374));
  });

  it('leaves a control already in view where it is, from where the body rested, whatever the browser scrolled', async () => {
    layout = { header: 90, footer: 80, content: 860, panel: 342 };
    const panel = await open();
    await waitFor(() => expect(panel).toHaveAttribute('data-pharos-scrollable'));
    screen.getByRole('button').focus();
    // The person left the body 400px down, with the field in view; the
    // browser then scrolls it its own way for the focus (Chromium and
    // Firefox centre the control, before `focusin`).
    panel.scrollTop = 400;
    panel.dispatchEvent(new Event('scroll'));
    const control = panel.querySelector('input')!;
    placeControl(panel, control, 600, 20);
    function browserScrollsForTheFocus() {
      panel.scrollTop = 500;
    }
    document.addEventListener('focusin', browserScrollsForTheFocus, { capture: true });
    control.focus();
    document.removeEventListener('focusin', browserScrollsForTheFocus, { capture: true });
    await waitFor(() => expect(panel.scrollTop).toBe(400));
  });

  it('gives a control that fits between the edges, but not with all its room, what room there is', async () => {
    layout = { header: 90, footer: 80, content: 860, panel: 342 };
    const panel = await open();
    await waitFor(() => expect(panel).toHaveAttribute('data-pharos-scrollable'));
    screen.getByRole('button').focus();
    const control = panel.querySelector('input')!;
    // 168px in a 172px body: 2px of room above and below.
    placeControl(panel, control, 600, 168);
    control.focus();
    await waitFor(() => expect(panel.scrollTop).toBe(768 - (342 - 80 - 2)));
  });

  it('shares the room there is evenly when it is less than the room on both sides', async () => {
    layout = { header: 90, footer: 80, content: 860, panel: 342 };
    const panel = await open();
    await waitFor(() => expect(panel).toHaveAttribute('data-pharos-scrollable'));
    screen.getByRole('button').focus();
    const control = panel.querySelector('input')!;
    // 150px in a 172px body: 22px to share, 11px above and 11px below
    // instead of 16px and 6px.
    placeControl(panel, control, 600, 150);
    control.focus();
    await waitFor(() => expect(panel.scrollTop).toBe(750 - (342 - 80 - 11)));
  });

  it('shows the top of a control taller than the body', async () => {
    layout = { header: 90, footer: 80, content: 860, panel: 342 };
    const panel = await open();
    await waitFor(() => expect(panel).toHaveAttribute('data-pharos-scrollable'));
    screen.getByRole('button').focus();
    const control = panel.querySelector('input')!;
    placeControl(panel, control, 600, 200);
    control.focus();
    await waitFor(() => expect(panel.scrollTop).toBe(600 - (90 + ROOM)));
  });

  it('leaves the content where it was when a control in the pinned footer takes the focus', async () => {
    layout = { header: 90, footer: 80, content: 860, panel: 342 };
    const panel = await open();
    await waitFor(() => expect(panel).toHaveAttribute('data-pharos-scrollable'));
    panel.querySelector('input')!.focus();
    panel.scrollTop = 120;
    panel.dispatchEvent(new Event('scroll'));
    // The browser scrolls the content for the footer's button (WebKit did).
    function browserScrollsForTheFocus() {
      panel.scrollTop = 400;
    }
    document.addEventListener('focusin', browserScrollsForTheFocus, { capture: true });
    screen.getByRole('button').focus();
    document.removeEventListener('focusin', browserScrollsForTheFocus, { capture: true });
    await waitFor(() => expect(panel.scrollTop).toBe(120));
  });

  it('keeps the content where it was when the browser scrolls for a control in the pinned footer a frame after the panel put it back', async () => {
    layout = { header: 90, footer: 80, content: 860, panel: 342 };
    const panel = await open();
    await waitFor(() => expect(panel).toHaveAttribute('data-pharos-scrollable'));
    panel.querySelector('input')!.focus();
    panel.scrollTop = 120;
    panel.dispatchEvent(new Event('scroll'));
    screen.getByRole('button').focus();
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    // WebKit, later than the panel's frame: the body to where the sticky
    // footer lies in the flow, on its own (no script writes it).
    scrollAsTheBrowser(panel, 518);
    expect(panel.scrollTop).toBe(120);
  });

  it('leaves a script’s scroll after the frame in which a control in the pinned footer took the focus', async () => {
    layout = { header: 90, footer: 80, content: 860, panel: 342 };
    const panel = await open();
    await waitFor(() => expect(panel).toHaveAttribute('data-pharos-scrollable'));
    screen.getByRole('button').focus();
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    // Halfway down, as the contract lets a script do once that frame passed.
    panel.scrollTop = 259;
    panel.dispatchEvent(new Event('scroll'));
    expect(panel.scrollTop).toBe(259);
  });

  it('leaves a script’s scroll to the end of the content after the frame in which a control in the pinned footer took the focus', async () => {
    layout = { header: 90, footer: 80, content: 860, panel: 342 };
    const panel = await open();
    await waitFor(() => expect(panel).toHaveAttribute('data-pharos-scrollable'));
    screen.getByRole('button').focus();
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    panel.scrollTop = 518;
    panel.dispatchEvent(new Event('scroll'));
    expect(panel.scrollTop).toBe(518);
  });

  it('puts back the members a script scrolls the panel with once the hold ends', async () => {
    layout = { header: 90, footer: 80, content: 860, panel: 342 };
    const panel = await open();
    await waitFor(() => expect(panel).toHaveAttribute('data-pharos-scrollable'));
    screen.getByRole('button').focus();
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    expect(Object.prototype.hasOwnProperty.call(panel, 'scrollTop')).toBe(true);
    await new Promise(function afterTheHold(resolve) {
      setTimeout(resolve, 400);
    });
    await nextFrames();
    expect(Object.prototype.hasOwnProperty.call(panel, 'scrollTop')).toBe(false);
  });

  it('lets the person scroll right after a control in the pinned footer took the focus', async () => {
    layout = { header: 90, footer: 80, content: 860, panel: 342 };
    const panel = await open();
    await waitFor(() => expect(panel).toHaveAttribute('data-pharos-scrollable'));
    screen.getByRole('button').focus();
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    fireEvent.wheel(panel, { deltaY: 200 });
    panel.scrollTop = 200;
    panel.dispatchEvent(new Event('scroll'));
    expect(panel.scrollTop).toBe(200);
  });

  it('leaves a script’s scroll alone once the hold for a control in the pinned footer has ended', async () => {
    layout = { header: 90, footer: 80, content: 860, panel: 342 };
    const panel = await open();
    await waitFor(() => expect(panel).toHaveAttribute('data-pharos-scrollable'));
    screen.getByRole('button').focus();
    await new Promise(function afterTheHold(resolve) {
      setTimeout(resolve, 400);
    });
    await nextFrames();
    panel.scrollTop = 300;
    panel.dispatchEvent(new Event('scroll'));
    expect(panel.scrollTop).toBe(300);
  });

  it('places the focused control again when the pinned edges grow after it took the focus', async () => {
    layout = { header: 74, footer: 64, content: 860, panel: 342 };
    const panel = await open();
    await waitFor(() => expect(panel).toHaveAttribute('data-pharos-scrollable'));
    screen.getByRole('button').focus();
    const control = panel.querySelector('input')!;
    placeControl(panel, control, 600, 20);
    control.focus();
    await waitFor(() => expect(panel.scrollTop).toBe(620 - (342 - 64 - ROOM)));
    // The edges take their scrolling look: a rule and more room.
    growEdges(panel, 91, 81);
    await waitFor(() => expect(panel.style.getPropertyValue('--pinned-footer-size')).toBe('81px'));
    expect(panel.scrollTop).toBe(620 - (342 - 81 - ROOM));
  });

  it('does not pull the body back to a focused control the person scrolled away from', async () => {
    layout = { header: 74, footer: 64, content: 860, panel: 342 };
    const panel = await open();
    await waitFor(() => expect(panel).toHaveAttribute('data-pharos-scrollable'));
    screen.getByRole('button').focus();
    const control = panel.querySelector('input')!;
    placeControl(panel, control, 600, 20);
    control.focus();
    await waitFor(() => expect(panel.scrollTop).toBe(620 - (342 - 64 - ROOM)));
    panel.scrollTop = 0;
    growEdges(panel, 91, 81);
    await waitFor(() => expect(panel.style.getPropertyValue('--pinned-footer-size')).toBe('81px'));
    expect(panel.scrollTop).toBe(0);
  });

  it('brings a control above the body down, its room below the header', async () => {
    layout = { header: 90, footer: 80, content: 860, panel: 342 };
    const panel = await open();
    await waitFor(() => expect(panel).toHaveAttribute('data-pharos-scrollable'));
    screen.getByRole('button').focus();
    // The person left the body 400px down; Shift+Tab reaches a field above it.
    panel.scrollTop = 400;
    panel.dispatchEvent(new Event('scroll'));
    const control = panel.querySelector('input')!;
    placeControl(panel, control, 300, 20);
    control.focus();
    // Its top 16px below the header: 300 − (90 + 16).
    await waitFor(() => expect(panel.scrollTop).toBe(194));
  });

  it('leaves a control a pointer presses where it is, partly under the footer', async () => {
    layout = { header: 90, footer: 80, content: 860, panel: 342 };
    const panel = await open();
    await waitFor(() => expect(panel).toHaveAttribute('data-pharos-scrollable'));
    screen.getByRole('button').focus();
    panel.scrollTop = 400;
    panel.dispatchEvent(new Event('scroll'));
    const control = panel.querySelector('input')!;
    // 250–270 in the panel, under the footer from 262: Tab would move it.
    placeControl(panel, control, 650, 20);
    pressWithAPointer(control, function focusOnPress() {
      control.focus();
    });
    await nextFrames();
    expect(panel.scrollTop).toBe(400);
  });

  it('leaves the control where it is when a pointer presses its label', async () => {
    layout = { header: 90, footer: 80, content: 860, panel: 342 };
    const panel = await open();
    await waitFor(() => expect(panel).toHaveAttribute('data-pharos-scrollable'));
    screen.getByRole('button').focus();
    panel.scrollTop = 400;
    panel.dispatchEvent(new Event('scroll'));
    const control = panel.querySelector('input')!;
    placeControl(panel, control, 650, 20);
    const label = control.closest('label')!;
    // The label hands its control the focus once its click is dispatched.
    pressWithAPointer(label, undefined, function focusOnClick() {
      control.focus();
    });
    await nextFrames();
    expect(panel.scrollTop).toBe(400);
  });

  it('places a control the keyboard reaches after a pointer pressed it', async () => {
    layout = { header: 90, footer: 80, content: 860, panel: 342 };
    const panel = await open();
    await waitFor(() => expect(panel).toHaveAttribute('data-pharos-scrollable'));
    screen.getByRole('button').focus();
    panel.scrollTop = 400;
    panel.dispatchEvent(new Event('scroll'));
    const control = panel.querySelector('input')!;
    placeControl(panel, control, 650, 20);
    pressWithAPointer(control, function focusOnPress() {
      control.focus();
    });
    await nextFrames();
    // Shift+Tab to the footer's button and Tab back: the keyboard's focus.
    keyDown('Tab');
    screen.getByRole('button').focus();
    keyDown('Tab');
    control.focus();
    // 670 − (342 − 80 − 16): its bottom 16px above the footer.
    await waitFor(() => expect(panel.scrollTop).toBe(424));
  });

  it('places a control a script focuses when a pointer presses another one', async () => {
    layout = { header: 90, footer: 80, content: 860, panel: 342 };
    const panel = await open();
    await waitFor(() => expect(panel).toHaveAttribute('data-pharos-scrollable'));
    const control = panel.querySelector('input')!;
    // A button above the field (the Cancel in the footer would close the panel).
    const button = document.createElement('button');
    button.textContent = 'Edit';
    control.closest('label')!.before(button);
    button.focus();
    placeControl(panel, control, 600, 20);
    // The button's click moves the focus to the field, far below.
    pressWithAPointer(button, undefined, function focusTheField() {
      control.focus();
    });
    await waitFor(() => expect(panel.scrollTop).toBe(374));
  });

  it('places a control a script focuses after a press that ended without a click', async () => {
    layout = { header: 90, footer: 80, content: 860, panel: 342 };
    const panel = await open();
    await waitFor(() => expect(panel).toHaveAttribute('data-pharos-scrollable'));
    screen.getByRole('button').focus();
    const control = panel.querySelector('input')!;
    placeControl(panel, control, 600, 20);
    // A touch that turned into a scroll: the browser cancels the press.
    fireEvent.pointerDown(control);
    fireEvent.pointerCancel(control);
    control.focus();
    await waitFor(() => expect(panel.scrollTop).toBe(374));
  });

  it('places a control a label elsewhere names, once the label is pressed', async () => {
    layout = { header: 90, footer: 80, content: 860, panel: 342 };
    const panel = await open();
    await waitFor(() => expect(panel).toHaveAttribute('data-pharos-scrollable'));
    screen.getByRole('button').focus();
    const control = panel.querySelector('input')!;
    control.id = 'owner-field';
    // A label above the field that names it, the field far below.
    const label = document.createElement('label');
    label.htmlFor = 'owner-field';
    label.textContent = 'Owner (below)';
    control.closest('label')!.before(label);
    placeControl(panel, control, 600, 20);
    pressWithAPointer(label, undefined, function focusOnClick() {
      control.focus();
    });
    await waitFor(() => expect(panel.scrollTop).toBe(374));
  });

  it('places a control a script focuses after a press released without a click', async () => {
    layout = { header: 90, footer: 80, content: 860, panel: 342 };
    const panel = await open();
    await waitFor(() => expect(panel).toHaveAttribute('data-pharos-scrollable'));
    screen.getByRole('button').focus();
    const control = panel.querySelector('input')!;
    placeControl(panel, control, 600, 20);
    // A mouse pressed the field and came up elsewhere (or a right click):
    // no click follows.
    fireEvent.pointerDown(control);
    fireEvent.pointerUp(document.body);
    await nextFrames();
    control.focus();
    await waitFor(() => expect(panel.scrollTop).toBe(374));
  });

  it('does not move a control a pointer focused when the pinned edges grow', async () => {
    layout = { header: 74, footer: 64, content: 860, panel: 342 };
    const panel = await open();
    await waitFor(() => expect(panel).toHaveAttribute('data-pharos-scrollable'));
    screen.getByRole('button').focus();
    panel.scrollTop = 400;
    panel.dispatchEvent(new Event('scroll'));
    const control = panel.querySelector('input')!;
    placeControl(panel, control, 650, 20);
    pressWithAPointer(control, function focusOnPress() {
      control.focus();
    });
    await nextFrames();
    growEdges(panel, 91, 81);
    await waitFor(() => expect(panel.style.getPropertyValue('--pinned-footer-size')).toBe('81px'));
    expect(panel.scrollTop).toBe(400);
  });

  it('places the next control from where it placed the last, before any scroll event reports it', async () => {
    layout = { header: 90, footer: 80, content: 860, panel: 342 };
    const panel = await open();
    await waitFor(() => expect(panel).toHaveAttribute('data-pharos-scrollable'));
    screen.getByRole('button').focus();
    const control = panel.querySelector('input')!;
    placeControl(panel, control, 600, 20);
    control.focus();
    await waitFor(() => expect(panel.scrollTop).toBe(374));
    // The focus moves on at once (a key held down): a control already in
    // view where the body now rests stays there.
    const next = document.createElement('button');
    next.textContent = 'Next';
    control.after(next);
    placeControl(panel, next, 500, 20);
    next.focus();
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    expect(panel.scrollTop).toBe(374);
  });

  it('moves only the body, nothing around it, when the edges grow', async () => {
    layout = { header: 74, footer: 64, content: 860, panel: 342 };
    const panel = await open();
    await waitFor(() => expect(panel).toHaveAttribute('data-pharos-scrollable'));
    screen.getByRole('button').focus();
    const control = panel.querySelector('input')!;
    placeControl(panel, control, 600, 20);
    control.focus();
    await waitFor(() => expect(panel.scrollTop).toBe(620 - (342 - 64 - ROOM)));
    const scrollIntoView = vi.fn();
    control.scrollIntoView = scrollIntoView;
    growEdges(panel, 91, 81);
    await waitFor(() => expect(panel.scrollTop).toBe(620 - (342 - 81 - ROOM)));
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it('lands the control in the same place while the panel is still scaled by its opening', async () => {
    layout = { header: 90, footer: 80, content: 860, panel: 342 };
    const panel = await open();
    await waitFor(() => expect(panel).toHaveAttribute('data-pharos-scrollable'));
    screen.getByRole('button').focus();
    const control = panel.querySelector('input')!;
    placeControl(panel, control, 600, 20);
    // Drawn at 96 %, as `scale(0.96)` does: the boxes shrink, the layout does not.
    const scale = 0.96;
    Object.defineProperty(panel, 'offsetHeight', { configurable: true, value: layout.panel });
    panel.getBoundingClientRect = function scaledPanelBox() {
      const height = layout.panel * scale;
      return { top: 0, bottom: height, left: 0, right: 288, width: 288, height } as DOMRect;
    };
    control.getBoundingClientRect = function scaledControlBox() {
      const top = (600 - panel.scrollTop) * scale;
      const height = 20 * scale;
      return { top, bottom: top + height, left: 0, right: 96, width: 96, height } as DOMRect;
    };
    control.focus();
    await waitFor(() => expect(panel.scrollTop).toBe(374));
  });

  it('lands the control in its place once the opening motion ends, though WebKit measured it mid-motion', async () => {
    layout = { header: 90, footer: 80, content: 860, panel: 342 };
    const panel = await open();
    await waitFor(() => expect(panel).toHaveAttribute('data-pharos-scrollable'));
    screen.getByRole('button').focus();
    const control = panel.querySelector('input')!;
    placeControl(panel, control, 600, 20);
    let moving = true;
    const { motion, endMotion } = openingMotion();
    panel.getAnimations = function runningSlide() {
      return moving ? [motion] : [];
    };
    slideMeasuredAfresh(panel, function isMoving() {
      return moving;
    });
    control.focus();
    // Mid-motion it lands 2px short of its place.
    await waitFor(() => expect(panel.scrollTop).toBe(372));
    moving = false;
    await act(async function theSlideEnds() {
      endMotion();
      await nextFrames();
    });
    // 620 − (342 − 80 − 16): its bottom 16px above the footer.
    expect(panel.scrollTop).toBe(374);
  });

  it('leaves a control the person scrolled during the opening motion where they left it', async () => {
    layout = { header: 90, footer: 80, content: 860, panel: 342 };
    const panel = await open();
    await waitFor(() => expect(panel).toHaveAttribute('data-pharos-scrollable'));
    screen.getByRole('button').focus();
    const control = panel.querySelector('input')!;
    placeControl(panel, control, 600, 20);
    const { motion, endMotion } = openingMotion();
    panel.getAnimations = function runningSlide() {
      return [motion];
    };
    control.focus();
    await waitFor(() => expect(panel.scrollTop).toBe(374));
    scrollPanel(panel, 300);
    await act(async function theSlideEnds() {
      endMotion();
      await nextFrames();
    });
    expect(panel.scrollTop).toBe(300);
  });

  it('places the control once a motion redirected midway ends, not when the first one gave way', async () => {
    layout = { header: 90, footer: 80, content: 860, panel: 342 };
    const panel = await open();
    await waitFor(() => expect(panel).toHaveAttribute('data-pharos-scrollable'));
    screen.getByRole('button').focus();
    const control = panel.querySelector('input')!;
    placeControl(panel, control, 600, 20);
    const first = openingMotion();
    const redirected = openingMotion();
    let running: Animation[] = [first.motion];
    panel.getAnimations = function runningMotion() {
      return running;
    };
    slideMeasuredAfresh(panel, function isMoving() {
      return running.length > 0;
    });
    control.focus();
    await waitFor(() => expect(panel.scrollTop).toBe(372));
    // A style change retargets the slide: the first transition is cancelled
    // and another one carries on moving the panel.
    running = [redirected.motion];
    await act(async function theSlideIsRedirected() {
      first.cancelMotion();
      await nextFrames();
    });
    expect(panel.scrollTop).toBe(372);
    running = [];
    await act(async function theRedirectedSlideEnds() {
      redirected.endMotion();
      await nextFrames();
    });
    expect(panel.scrollTop).toBe(374);
  });

  it('leaves the content alone when the focus moves on before the opening motion ends', async () => {
    layout = { header: 90, footer: 80, content: 860, panel: 342 };
    const panel = await open();
    await waitFor(() => expect(panel).toHaveAttribute('data-pharos-scrollable'));
    screen.getByRole('button').focus();
    const control = panel.querySelector('input')!;
    placeControl(panel, control, 600, 20);
    let moving = true;
    const { motion, endMotion } = openingMotion();
    panel.getAnimations = function runningSlide() {
      return moving ? [motion] : [];
    };
    slideMeasuredAfresh(panel, function isMoving() {
      return moving;
    });
    control.focus();
    await waitFor(() => expect(panel.scrollTop).toBe(372));
    // On to the footer's button, which never moves the content.
    screen.getByRole('button').focus();
    await act(nextFrames);
    moving = false;
    await act(async function theSlideEnds() {
      endMotion();
      await nextFrames();
    });
    expect(panel.scrollTop).toBe(372);
  });

  it('leaves the content alone when the panel closes before the opening motion ends', async () => {
    layout = { header: 90, footer: 80, content: 860, panel: 342 };
    const panel = await open();
    await waitFor(() => expect(panel).toHaveAttribute('data-pharos-scrollable'));
    screen.getByRole('button').focus();
    const control = panel.querySelector('input')!;
    placeControl(panel, control, 600, 20);
    let moving = true;
    const { motion, endMotion } = openingMotion();
    panel.getAnimations = function runningSlide() {
      return moving ? [motion] : [];
    };
    slideMeasuredAfresh(panel, function isMoving() {
      return moving;
    });
    control.focus();
    await waitFor(() => expect(panel.scrollTop).toBe(372));
    cleanup();
    moving = false;
    await act(async function theSlideEnds() {
      endMotion();
      await nextFrames();
    });
    expect(layout.scrolled).toBe(372);
  });

  it('unpinned, brings a control in the footer into view, as the whole panel scrolls', async () => {
    layout = { header: 145, footer: 129, content: 290, panel: 208 };
    const panel = await open();
    await waitFor(() => expect(panel).toHaveAttribute('data-pharos-unpinned'));
    const control = screen.getByRole('button');
    placeControl(panel, control, 250, 20);
    // Unpinned, the CSS gives no scroll padding.
    panel.style.scrollPaddingTop = '0px';
    panel.style.scrollPaddingBottom = '0px';
    panel.querySelector('input')!.focus();
    control.focus();
    // Its bottom at the panel's bottom: 270 − 208.
    await waitFor(() => expect(panel.scrollTop).toBe(62));
  });

  it('leaves the scroll alone when the edges grow and nothing inside has the focus', async () => {
    layout = { header: 74, footer: 64, content: 860, panel: 342 };
    const panel = await open();
    await waitFor(() => expect(panel).toHaveAttribute('data-pharos-scrollable'));
    const outside = document.createElement('button');
    document.body.appendChild(outside);
    outside.focus();
    const control = panel.querySelector('input')!;
    placeControl(panel, control, 600, 20);
    panel.scrollTop = 30;
    growEdges(panel, 91, 81);
    await waitFor(() => expect(panel.style.getPropertyValue('--pinned-footer-size')).toBe('81px'));
    expect(panel.scrollTop).toBe(30);
    outside.remove();
  });
});

/** A panel whose pinned edges start being managed only once `managed` is set. */
function LatePanel({ managed }: { managed: boolean }) {
  const [panel, setPanel] = useState<HTMLDivElement | null>(null);
  usePinnedEdges(managed ? panel : null, {
    header: '[data-pharos-slot="dialog-header"]',
    footer: '[data-pharos-slot="dialog-footer"]',
  });
  return (
    <div ref={setPanel} data-pharos-slot="dialog-content">
      <div data-pharos-slot="dialog-header">Leave Nimbus?</div>
      <label>
        Also delete my drafts
        <input type="checkbox" />
      </label>
      <div data-pharos-slot="dialog-footer">
        <button type="button">Stay</button>
      </div>
    </div>
  );
}

describe('A panel the focus moved into before its edges were pinned', () => {
  it('reveals the focused control from the top, where the panel opens', async () => {
    layout = { header: 90, footer: 80, content: 860, panel: 342 };
    const { rerender } = render(<LatePanel managed={false} />);
    const panel = document.querySelector<HTMLElement>('[data-pharos-slot="dialog-content"]')!;
    // A dialog's initial focus landed first, and the browser scrolled the
    // content for it.
    screen.getByRole('button', { name: 'Stay' }).focus();
    panel.scrollTop = 300;
    rerender(<LatePanel managed />);
    await waitFor(() => expect(panel.scrollTop).toBe(0));
  });
});

describe('Sheet without a header or a footer', () => {
  it('measures no pinned edge, so its scroll padding is only the focus ring room', async () => {
    layout = { header: 90, footer: 80, content: 860, panel: 342 };
    render(
      <Sheet defaultOpen>
        <SheetContent aria-label="Navigation">
          <a href="#home">Home</a>
        </SheetContent>
      </Sheet>,
    );
    const panel = await screen.findByRole('dialog');
    await waitFor(() => expect(panel).toHaveAttribute('data-pharos-scrollable'));
    expect(panel.style.getPropertyValue('--pinned-header-size')).toBe('0px');
    expect(panel.style.getPropertyValue('--pinned-footer-size')).toBe('0px');
    expect(panel).not.toHaveAttribute('data-pharos-unpinned');
  });
});

describe('SidePanel in its inline form', () => {
  /** Puts the inline body's top at `top` in the viewport, as a browser would lay it out. */
  function placeBodyAt(body: HTMLElement, top: number) {
    body.getBoundingClientRect = function boxAt() {
      return DOMRect.fromRect({ x: 0, y: top, width: 384, height: 300 });
    };
  }

  it('is as tall as the viewport below where it starts, under a top bar', async () => {
    layout = { header: 90, footer: 80, content: 300, panel: 300 };
    const body = await openInlineSidePanel();
    placeBodyAt(body, 64);
    window.dispatchEvent(new Event('resize'));
    expect(body.style.getPropertyValue('--side-panel-visible-top')).toBe('64px');
  });

  it('follows the page as it scrolls, until it sticks to the top', async () => {
    layout = { header: 90, footer: 80, content: 300, panel: 300 };
    const body = await openInlineSidePanel();
    placeBodyAt(body, 30);
    document.dispatchEvent(new Event('scroll'));
    expect(body.style.getPropertyValue('--side-panel-visible-top')).toBe('30px');
    // Stuck (or pushed up past the top): the whole viewport is its own.
    placeBodyAt(body, -12);
    document.dispatchEvent(new Event('scroll'));
    expect(body.style.getPropertyValue('--side-panel-visible-top')).toBe('0px');
  });

  it('starting below the viewport, it has none of it yet', async () => {
    layout = { header: 90, footer: 80, content: 300, panel: 300 };
    const body = await openInlineSidePanel();
    placeBodyAt(body, window.innerHeight + 200);
    window.dispatchEvent(new Event('resize'));
    expect(body.style.getPropertyValue('--side-panel-visible-top')).toBe(`${window.innerHeight}px`);
  });
});
