/** Where the mouse rests, in the window's coordinates. */
export interface MousePlace {
  readonly x: number;
  readonly y: number;
}

/** The middle of an element: where a mouse that rests over it is. */
export function middleOf(element: Element): MousePlace {
  const box = element.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

/**
 * What Safari sends to whatever lies under a mouse that stays still, once
 * the content under it has moved: a `pointerover`, a `pointermove` and a
 * `mousemove` with no movement, at the place it rests. A busy Safari sends
 * them before the frame that carries the `scroll` event of the scroll that
 * brought them; sent in the same task as that scroll, they come before it in
 * every engine.
 */
export function sendSafarisMadeUpMove(at: MousePlace): void {
  const under = document.elementFromPoint(at.x, at.y);
  if (under === null) throw new Error(`nothing under the mouse at ${at.x},${at.y}`);
  const where = { bubbles: true, cancelable: true, clientX: at.x, clientY: at.y };
  under.dispatchEvent(new PointerEvent('pointerover', where));
  under.dispatchEvent(new PointerEvent('pointermove', where));
  under.dispatchEvent(new MouseEvent('mousemove', where));
}

/** The element that scrolls `element` into sight: its nearest ancestor with more than it shows. */
export function scrollerOf(element: Element): HTMLElement {
  for (let node = element.parentElement; node !== null; node = node.parentElement) {
    if (node.scrollHeight > node.clientHeight) return node;
  }
  throw new Error('nothing around the element scrolls');
}

/** The next frame: by then the browser has sent the `scroll` events it owed. */
export function nextFrame(): Promise<void> {
  return new Promise(function onNextFrame(resolve) {
    requestAnimationFrame(function frameArrived() {
      resolve();
    });
  });
}
