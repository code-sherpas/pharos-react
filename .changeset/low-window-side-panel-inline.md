---
'@code-sherpas/pharos-react': patch
---

`SidePanel` beside the content (its inline form, from 64rem up): in a low window the title and the actions stay in view. A deliberate visual change, with no height breakpoint and no new token or prop; the modal form has had it since 5.3.3.

- `SidePanelHeader` stays at the top of the panel and `SidePanelFooter` at the bottom, and only the content between them scrolls. Until now the whole panel body scrolled, so in a small laptop window (1038×485) the title scrolled away and the actions were only reached at the end.
- The panel's body is as tall as the part of the viewport below where it starts. Before, it was as tall as the whole viewport, so under an app's top bar its bottom, footer included, was below the window until the page was scrolled. It still sticks to the top of the window while the content beside it scrolls the page, which it does on its own.
- The scrolling element is the panel's body, now marked `data-pharos-slot="side-panel-body"`. While its content scrolls it carries `data-pharos-scrollable`, and a rule sets the pinned header and footer apart from it; with room to spare it looks exactly as before.
- A control that takes the focus, opening the panel included, is scrolled clear of the pinned header and footer, its focus ring included (WCAG 2.4.11).
- When the header and the footer together would leave the content less than 3rem (`spacing.12`), nothing is pinned and the whole body scrolls, as before, so all of it stays reachable (the body carries `data-pharos-unpinned`). The same rule as `Sheet`, `Dialog` and `AlertDialog`.
- Crossing the breakpoint while open still turns it into the modal `Sheet`, which keeps all of this, and back.
- Like the modal form, a single-class `className` on `SidePanelHeader` / `SidePanelFooter` no longer overrides their `position`, padding, `margin-inline` or background in the inline form either; overriding needs a more specific selector.
