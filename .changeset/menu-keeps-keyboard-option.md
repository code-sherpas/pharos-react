---
'@code-sherpas/pharos-react': patch
---

DropdownMenu: with the mouse resting over a menu that scrolls, the option reached with the arrow keys keeps the highlight and the focus in Safari too. Before, when the rows scrolled under the still mouse, Safari sent a `mousemove` to the row now under it and the highlight jumped there, so Enter chose that row instead of the one reached with the keys. Now the mouse takes the highlight only when it really moves, as in Chrome and Firefox. The row's own `onMouseMove` still gets every move. No API change.
