---
'@code-sherpas/pharos-react': minor
---

Badge no longer looks like a Button beside it. Every variant takes `radius-md` instead of the pill,
which stays the shape of an action, and `outline` trades the `neutral-500` border that marks a
control for the `border-subtle` hairline of cards and dividers. A status and the action that
changes it, side by side in each row of a list, now read as information and action at a glance,
by shape and border rather than by colour. No API change: the variants and props are the same.
