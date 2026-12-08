---
'@code-sherpas/pharos-react': major
'@examples/saas-demo': patch
---

Requires `@code-sherpas/pharos-tokens` `^1.4.1` (was `^1.3.0`): `ScrollArea` reads the scroll-edge shadows that pharos-tokens publishes since 1.4.0 (`shadow.scroll-edge-top` and `shadow.scroll-edge-bottom`, decision D44), with the visible value 1.4.1 gives them (`0 ±6px 8px -4px rgb(0 0 0 / 0.16)`). This peer bump is the only breaking change: no component, prop or variant changes. Install pharos-tokens 1.4.1 alongside this release: `pnpm add @code-sherpas/pharos-react@^6 @code-sherpas/pharos-tokens@^1.4.1`.

Add `ScrollArea`: a zone of limited height whose content scrolls inside it, which shows without the person having to try that there is more content, and on which side. Deep import `@code-sherpas/pharos-react/ScrollArea`.

- The system's scrollbar is never hidden nor replaced: it shows whenever the person's system shows it.
- A shadow marks each edge past which content remains, only while some does; it fades in by its opacity, nothing moves, and it lets clicks through.
- While its content overflows (taller, or only wider, than the zone), the zone is a `role="region"` named by the consumer — `aria-label` or `aria-labelledby`, required by the type — that Tab reaches (`tabindex="0"`) with a visible focus ring, and that the arrows, Page Up, Page Down, Home and End scroll. While its content fits it is a plain `div`; if it stops overflowing while it holds the focus, it stays reachable until the focus leaves.
- A control focused near an edge is scrolled clear of the shadow, its focus ring included (`scroll-padding` of `spacing.4`: the shadow reaches 10px into the zone, the ring 4px around the control; WCAG 2.4.11).
- `data-pharos-scrollable`, `data-pharos-overflow-top` and `data-pharos-overflow-bottom` on the scrolling element (`data-pharos-slot="scroll-area-viewport"`) say where content remains; measured again when it scrolls or when it or its content change size.
- When content arrives — entries added, or one that grows — the zone is measured again even though it keeps its size, and it never moves the person: at the end, the bottom shadow appears; further up, it stays; and a zone that starts to overflow becomes the reachable, named region. Following the end as content arrives is the application's, through `ref`.
- Its height is the consumer's: `className` and `style` go to the root. Every other prop goes to the scrolling element — `ref` (to scroll it from code), `id`, `onScroll`, `aria-describedby`, `data-*`.
