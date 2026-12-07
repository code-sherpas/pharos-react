import type { Page } from '@playwright/test';

// A phone's on-screen keyboard for a desktop browser, which has none: it covers
// the bottom of the window without resizing it (iOS Safari, Chrome on Android
// by default), so only the visual viewport — the part the browser shows — gets
// shorter, and the browser may scroll it. Install it with
// `page.addInitScript(installOnScreenKeyboard)` before the page loads.
// Shared by dialog-keyboard.spec.ts and safe-area.spec.ts.

/** About what an iPhone keyboard with its suggestion bar takes, in CSS px. */
export const KEYBOARD = 336;
/** The same keyboard with the phone turned sideways. */
export const KEYBOARD_TURNED = 160;

interface OnScreenKeyboard {
  open(height: number, scrolledBy?: number): void;
  close(): void;
}

declare global {
  interface Window {
    onScreenKeyboard: OnScreenKeyboard;
  }
}

/** A visual viewport the window's keyboard shortens; the window itself keeps its size. */
export function installOnScreenKeyboard() {
  const visualViewport = new EventTarget();
  const keyboard = { height: 0, scrolledBy: 0 };
  Object.defineProperties(visualViewport, {
    width: { get: () => window.innerWidth },
    height: { get: () => window.innerHeight - keyboard.height },
    offsetLeft: { get: () => 0 },
    offsetTop: { get: () => keyboard.scrolledBy },
    pageLeft: { get: () => window.scrollX },
    pageTop: { get: () => window.scrollY + keyboard.scrolledBy },
    scale: { get: () => 1 },
  });
  Object.defineProperty(window, 'visualViewport', {
    configurable: true,
    get: () => visualViewport,
  });
  // A real visual viewport also changes when the window does.
  window.addEventListener('resize', function windowResized() {
    visualViewport.dispatchEvent(new Event('resize'));
  });
  function change(height: number, scrolledBy: number) {
    keyboard.height = height;
    keyboard.scrolledBy = scrolledBy;
    visualViewport.dispatchEvent(new Event('resize'));
    visualViewport.dispatchEvent(new Event('scroll'));
  }
  window.onScreenKeyboard = {
    open(height: number, scrolledBy = 0) {
      change(height, scrolledBy);
    },
    close() {
      change(0, 0);
    },
  };
}

export function openKeyboard(page: Page, scrolledBy = 0, height = KEYBOARD) {
  return page.evaluate(
    function open([keyboardHeight, by]) {
      window.onScreenKeyboard.open(keyboardHeight, by);
    },
    [height, scrolledBy] as const,
  );
}

export function closeKeyboard(page: Page) {
  return page.evaluate(function close() {
    window.onScreenKeyboard.close();
  });
}
