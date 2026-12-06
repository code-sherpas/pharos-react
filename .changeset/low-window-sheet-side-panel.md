---
'@code-sherpas/pharos-react': patch
---

`Sheet` and `SidePanel` in its modal form: in a low window the title and the actions stay in view. A deliberate visual change, on all four sides of the Sheet, for every height, with no height breakpoint and no new token or prop.

- `SheetHeader` stays at the top of the panel and `SheetFooter` at the bottom, whichever side the Sheet opens from (`top`, `right`, `bottom`, `left`). Only the content between them scrolls. Until now the whole panel scrolled, so on a phone turned sideways (844×390) or in a small laptop window (1038×485) the title scrolled away and the actions were only reached at the end.
- `SidePanel` gets the same below its breakpoint (64rem), where it opens as the modal Sheet: `SidePanelHeader` and `SidePanelFooter` stay in view. Its inline form, beside the content, does not change.
- While the content scrolls, a rule sets the pinned header and footer apart from it (the panel carries `data-pharos-scrollable`). With room to spare nothing scrolls and the panel looks exactly as before. A Sheet without a header or a footer keeps the same padding and layout; the only difference is a scroll padding of `spacing.1` at its top and bottom, which keeps a focused control's ring clear of the panel's edges.
- Header and footer take over the panel's top and bottom padding only when they come first and last — in the panel, or in its first and last child, such as a `<form>` that holds the header, the fields and the footer. Something placed before the header, or after the footer, keeps the panel's padding. `Dialog` and `AlertDialog` follow the same rule now: until this release a header nested anywhere further down took over the padding too.
- A control that takes the focus is scrolled clear of the pinned header and footer, its focus ring included (WCAG 2.4.11), and wholly into view when it fits there.
- When the header and the footer together would leave the content less than 3rem (`spacing.12`) — at 400 % zoom (320×256), for instance — nothing is pinned and the whole panel scrolls, as before, so all of its content stays reachable (the panel carries `data-pharos-unpinned`). The same rule as `Dialog` and `AlertDialog` since 5.3.2.
