---
'@code-sherpas/pharos-react': patch
---

`Sheet`, `SidePanel` in its modal form, `Dialog` and `AlertDialog`: when something comes before the header — a step indicator, a badge — or after the footer, the pinned header and footer now stick to the panel's very edges. Until this release the panel kept its padding above that header (and below that footer), so in a low window (844×390, 1038×485, 320×256) the pinned header stuck 24px below the panel's top edge: the scrolling content showed through that strip above the title, and a field that took the focus could end up partly under the header, because the scroll padding did not count the strip (WCAG 2.4.11).

- While it has a header, the panel has no top padding, and while it has a footer, no bottom padding, wherever they are. What comes before the header (after the footer) keeps the room the padding gave it, so with room to spare everything sits exactly where it did.
- Pinned after something else, the header owns the gap above it, painted, so the title has room above it and nothing scrolls into view over it; the same for the footer at the bottom. The scroll padding is the header's (footer's) size again, so a control that takes the focus is scrolled wholly clear of them.
- "First" and "last" skip what renders nothing: a `<form>` that starts with an `<input type="hidden">` (a CSRF token, a server action's id) still has its header first. A header first in a layout `<div>` inside that form counts as first too.
- With something before it, a header nested deeper than a direct child of the panel (or first in one of its children) gets 16px above its title, added to the consumer's own spacing; a consumer's own `padding-top` on a header with something before it is no longer kept there.
- A header that comes first and a footer that comes last (in the panel, in its first and last child, such as a `<form>`, or one level further) look and behave as before, and so do a Sheet without a header or a footer, the 3rem rule (`data-pharos-unpinned`) and `SidePanel`'s inline form.
