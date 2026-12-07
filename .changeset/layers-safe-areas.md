---
'@code-sherpas/pharos-react': patch
---

Layers that reach an edge of the screen keep their content out of the areas a phone's system takes there: an iPhone's home bar at the bottom, its island or notch at the top, and the sides when it is turned. On an iPhone, the actions of a bottom `Sheet`'s `SheetFooter` now sit above the home bar instead of under it, with the footer still pinned. No new prop or token.

- The areas are what `env(safe-area-inset-*)` reports, which an app gets when it fills the screen (`<meta name="viewport" content="…, viewport-fit=cover">`). Elsewhere — a desktop browser, or an app without `viewport-fit=cover` — they are 0 and nothing changes on screen.
- `Sheet`, on every `side`, and so `SidePanel` in its modal form: on each edge the panel touches, its padding, and that of the pinned `SheetHeader` and `SheetFooter`, grows by the area there. The header and the footer still paint that area, down to the screen's edge, so nothing scrolls into view through it.
- `Dialog` at full screen (below `breakpoint.compact`): the same on all four edges. While the on-screen keyboard is open the panel ends above it, away from the home bar, so it keeps no room for it. The centered `Dialog` and `AlertDialog` never touch an edge and do not change.
- `Toaster`: the default distance from the edge (16px) adds the area on that edge, and on the sides. An `offset` you set is the distance from the screen's edge as given; add `env(safe-area-inset-top)` to it yourself if your layout needs it.
- `SidePanel` beside the content (inline form) lives in your layout, not against the screen's edge: it keeps no area; your layout does.
- Inside a `Sheet` or a full-screen `Dialog`, the pinned header's and footer's side margins are now `margin-left` / `margin-right` instead of `margin-inline`; a more specific selector of yours that sets `margin-inline` still overrides them.
