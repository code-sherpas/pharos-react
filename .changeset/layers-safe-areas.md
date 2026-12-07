---
'@code-sherpas/pharos-react': patch
---

Layers that reach an edge of the screen keep their content out of the areas a phone's system takes there: an iPhone's home bar at the bottom, its island or notch at the top, and the sides when it is turned. On an iPhone, the actions of a bottom `Sheet`'s `SheetFooter` now sit above the home bar instead of under it, with the footer still pinned. No new prop or token.

- The areas are what `env(safe-area-inset-*)` reports, which an app gets when it fills the screen (`<meta name="viewport" content="…, viewport-fit=cover">`). Elsewhere — a desktop browser, or an app without `viewport-fit=cover` — they are 0 and nothing changes on screen.
- `Sheet`, on every `side`, and so `SidePanel` in its modal form: on each edge the panel touches, its padding, and that of the pinned `SheetHeader` and `SheetFooter`, grows by the area there. The header and the footer still paint that area, down to the screen's edge, so nothing scrolls into view through it.
- `Dialog` at full screen (below `breakpoint.compact`): the same on all four edges. While the on-screen keyboard is open the panel ends above it, away from the home bar, so it keeps no room for it.
- The centered `Dialog` and `AlertDialog` keep their margin (24px above and below, 16px on the sides) from the edge of the area the system leaves instead of the screen's edge, and are centred in it: one taller than the screen (long content, text at 200 %) starts below the island and ends above the home bar.
- `Select`, `Combobox`, `DropdownMenu` and `Popover`: the room Base UI keeps between a floating list and the screen's edge (5px) adds the system's area there, so a long list that fills the space it has never puts an option under the home bar or the island. The areas are read once per page and again when the window resizes (turning the phone).
- `Sheet` with `side="top"` or `side="bottom"`, however tall its content, now stops short of the area at the edge it does not touch (the home bar, or the island), as an iPhone's own sheets do.
- `Toaster`: the default distance from the edge (16px) adds the area on that edge, and on the sides. An `offset` you set is the distance from the screen's edge as given; add `env(safe-area-inset-top)` or `env(safe-area-inset-bottom)` to it yourself if your layout needs it.
- Known cost: content placed before a pinned header (or after a pinned footer) in a layer that touches that edge gets the area added between it and the title (or the actions) while the header is not stuck, since the header keeps the room it needs once it sticks to the screen's edge. Only on a phone with that area; nothing changes elsewhere.
- `SidePanel` beside the content (inline form) lives in your layout, not against the screen's edge: it keeps no area; your layout does.
- Inside a `Sheet` or a full-screen `Dialog`, the pinned header's and footer's side margins are now `margin-left` / `margin-right` instead of `margin-inline`; a more specific selector of yours that sets `margin-inline` still overrides them.
