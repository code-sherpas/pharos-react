---
'@code-sherpas/pharos-react': patch
---

Select and Combobox: with the mouse resting over a list that scrolls, the option reached with the arrow keys keeps the highlight (and, in a Select, the focus) in Safari too. Before, when the options scrolled under the still mouse, Safari sent a `mousemove` to the option now under it and the highlight jumped there, so Enter chose that option instead of the one reached with the keys. Now the mouse takes the highlight only when it really moves, as in Chrome and Firefox, and as the DropdownMenu already does. The option's own `onMouseMove` still gets every move. No API change.
