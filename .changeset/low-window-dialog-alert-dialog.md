---
'@code-sherpas/pharos-react': patch
---

`Dialog` and `AlertDialog`: in a low window the title and the actions stay in view. A deliberate visual change, for every height, with no height breakpoint and no new token or prop.

- The header stays at the top of the panel and the footer at the bottom, in every form: the centered `Dialog`, the `AlertDialog`, and (as before) the full-screen `Dialog` below the compact width. Only the content between them scrolls. Until now, from 40rem up, the footer sat at the end of the content and was reached by scrolling the whole panel; on a phone turned sideways (844×390) or in a small laptop window the title scrolled away.
- The centered panel stays centered: a low window does not make it full screen.
- While the content scrolls, a rule sets the pinned header and footer apart from it (the panel carries `data-pharos-scrollable`). With room to spare nothing scrolls, and the panel looks exactly as before.
- A control that takes the focus is scrolled clear of the pinned header and footer, its focus ring included (WCAG 2.4.11), and wholly into view when it fits there (for a textarea too, not just its caret).
- When the header and the footer together would leave the content less than 3rem (`spacing.12`) — a long title and actions that wrap, at 400 % zoom (320×256), or a phone turned sideways with the keyboard open — nothing is pinned and the whole panel scrolls, as before, so all of its content stays reachable (the panel carries `data-pharos-unpinned`).
