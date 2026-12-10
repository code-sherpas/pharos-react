---
'@code-sherpas/pharos-react': major
---

The lowest versions of its peers Pharos works with are now React 19 and Base UI 1.6: `peerDependencies` asks for `react` and `react-dom` `>=19` (it said `>=18`) and `@base-ui/react` `^1.6.0` (it said `^1.4.1`). Pharos is now also tested with exactly those lowest versions, not only with the latest.

Why:

- **React 18 never worked.** Pharos components take `ref` as an ordinary prop, which only React 19 passes to a function component. On React 18 the ref is dropped, so:
  - a consumer's ref to Button, IconButton, Input, Textarea, Spinner, Avatar, the Dialog panel, ScrollArea or the AlertDialog Cancel stays `null`;
  - the components' own behaviour breaks too:
    - an AlertDialog does not start on Cancel;
    - a multi-select Combobox opens its list away from its chips;
    - an inline SidePanel does not take the focus;
    - DropdownMenu and Popover overflow a low window;
  - a server-streamed page behind an open SidePanel renders on the client instead of hydrating.
- **Base UI 1.4 and 1.5 break accessibility.**
  - With 1.4.1, an opening dialog moves the focus to its first control even after it was already moved inside.
  - With 1.5.0, a menu's trigger keeps `aria-expanded="false"` while its menu is open, so a screen reader announces it closed (WCAG 4.1.2).
  - With 1.5.0, closing a menu opened with the keyboard by pressing Escape does not return the focus to its trigger (WCAG 2.4.3).
  - Base UI 1.6.0 fixes all three.

What to do: use React 19 and React DOM 19 (any 19.x or later), and `@base-ui/react` 1.6.0 or later. Nothing else changes: no component, prop or style moved, and with those versions everything works as before.
