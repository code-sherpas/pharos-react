---
'@code-sherpas/pharos-react': minor
'@examples/saas-demo': patch
---

**Deliberate visual change** in `Dialog`, `AlertDialog`, `Sheet` and `SidePanel` (both forms): while their body scrolls, the line that set the pinned header and footer apart on both edges is gone. In its place, the same edge shadow as `ScrollArea`'s marks each side past which content remains, and only that side: under the header while some content lies above, over the footer while some lies below; on the panel's own edge where nothing is pinned there (no header or footer, or a panel too low to pin them). It fades in by its opacity, nothing moves, it lets clicks through and it is not announced. The `Dialog` at full screen (below `breakpoint.compact`) follows the same rule: it no longer draws the line whether or not it scrolls, so a full-screen dialog that does not scroll shows nothing between its header, body and footer.

- `data-pharos-scrollable` keeps its meaning. The panel (SidePanel inline: its body, `data-pharos-slot="side-panel-body"`) now also carries `data-pharos-overflow-top` and `data-pharos-overflow-bottom`, the same attributes and the same measure as `ScrollArea`, measured again whenever it scrolls.
- The shadows are two `aria-hidden` elements, `data-pharos-slot="scroll-edge-shadow"` with `data-pharos-edge="top|bottom"`, rendered first and last inside the element that scrolls. They take no room in the layout; a consumer's own `:first-child` / `:last-child` selectors on the panel's children no longer match the header or the footer.
- A control that takes the focus is kept clear of the shadow too (WCAG 2.4.11): the room between it and a pinned header or footer grows from `spacing.1` to `spacing.3`, the shadow's reach. A control that fits between them, but not with that room on both sides, is kept wholly between them with the room there is shared above and below.
