---
'@code-sherpas/pharos-react': patch
---

`DropdownMenu` and `Popover` stay inside a low window — a phone held sideways, a small laptop window, 400 % zoom — and scroll their content instead of running off the screen. `DropdownMenuContent` and `PopoverContent` are never taller than the room between their trigger and the window's edge (Base UI's `--available-height`, as `Select` and `Combobox` already do) nor wider than the window (`--available-width`; `PopoverContent` keeps its `20rem` cap below that). The arrow keys still reach a menu's last option and bring it into view; a long popover is scrolled with the mouse wheel, Home / End, the arrow keys and Page Up / Page Down, and a control inside it scrolls into view, clear of the edge, when it takes focus. There is no height breakpoint and no new token: the limit is whatever room is left.

When a popover opening above or below its trigger fits on neither side, it now stays on that axis and shrinks, like the menu, instead of jumping to the trigger's flank and covering what sits beside it (Base UI's `collisionAvoidance` with `fallbackAxisSide: 'none'`); a popover opening to the left or right keeps Base UI's default. With room to spare, the menu and the popover look and sit exactly as before.
