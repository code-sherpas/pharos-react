import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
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
) {
  const original =
    Object.getOwnPropertyDescriptor(HTMLElement.prototype, name) ??
    Object.getOwnPropertyDescriptor(Element.prototype, name);
  Object.defineProperty(HTMLElement.prototype, name, {
    configurable: true,
    get(this: HTMLElement) {
      return read(this);
    },
    // Base UI's scroll lock writes the page's scrollTop: the layout decides it.
    set() {},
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
  stubGetter('scrollTop', function scrolledBy(element) {
    return isPanel(element) ? (layout.scrolled ?? 0) : 0;
  });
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

  it('a control that takes the focus is brought wholly into the body', async () => {
    layout = { header: 90, footer: 80, content: 860, panel: 342 };
    const panel = await open();
    await waitFor(() => expect(panel).toHaveAttribute('data-pharos-scrollable'));
    // The focus starts elsewhere (the field itself, or Cancel): move it away first.
    screen.getByRole('button').focus();
    const control = panel.querySelector('input')!;
    const scrollIntoView = vi.fn();
    control.scrollIntoView = scrollIntoView;
    control.focus();
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'nearest', inline: 'nearest' });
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
