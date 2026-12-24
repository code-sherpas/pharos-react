# @code-sherpas/pharos-react

## 7.3.0

### Minor Changes

- 771fa73: New `FileUpload` (D52): gives the application a file the person has on their computer or phone. `label` says what the file is for and `description` what is accepted, visible before choosing and tied to the controls. A button (`chooseLabel`) opens the system's file picker with a click, Enter, Space or a tap; where a pointer can drag, the zone also takes a dropped file (`dropHint`), highlighting while one is dragged over it — dragging is never the only way. A file dropped elsewhere on the page no longer makes the browser leave it. With `accept` (as on `<input type="file">`) and `maxSize` (bytes), a file that does not fit is turned away as soon as it is chosen or dropped and never reaches `onFileChange`; `onFileReject` gets why and the facts (`type`, `size` with both sizes, or `count` when several were dropped), and the application says it in `error`, shown under the zone with an icon, tied to the controls and announced from a region that exists from the start; the same `error` reports what the application found reading a chosen file. Once chosen, the zone shows its name and size (formatted for `locale`) with `changeLabel` and `removeLabel`; the focus moves to `changeLabel` when the person chose it, and back to `chooseLabel` when they remove it. One file at a time; several is a later, compatible addition. `disabled` while it uploads; `name` sends the file with a form. Controlled with `file` or not with `defaultFile`. It does not upload: the application does. Pharos puts no text in it. Works at 320 px. Also at `@code-sherpas/pharos-react/FileUpload`.
- afa65b5: New `Progress` (D51): how far a task that takes a while has got, when the part done is known — uploading a file, exporting a report — and whether it is still moving. The application says where the task stands with `status`: `progressing` (the default), `stalled`, `failed` or `complete`; `value={null}` while nobody knows how much is done, and the bar then moves continuously, or stands still and striped when the person asks for reduced motion. Every status but `progressing` has an icon and its own `statusText`, required for those three, so none rests on colour; the bar keeps where it stopped when the task fails and fills when it completes. The bar is a `progressbar` named by `label`, whose value is the application's `valueText` ("4.2 MB of 11 MB"), shown beside the label and read whenever the person goes to it; it is not announced as it moves. A change of `status` is announced once, politely — the label, then `statusText` — from a live region that exists before the first change; giving a `statusText` when the task moves again after a stall announces the recovery. What the person can do — "Cancel", "Retry" — goes in `action`, beside the bar. Pharos puts no text in it. Works at 320 px. Also at `@code-sherpas/pharos-react/Progress`.

## 7.2.0

### Minor Changes

- b5f60a8: Badge no longer looks like a Button beside it. Every variant takes `radius-md` instead of the pill,
  which stays the shape of an action, and `outline` trades the `neutral-500` border that marks a
  control for the `border-subtle` hairline of cards and dividers. A status and the action that
  changes it, side by side in each row of a list, now read as information and action at a glance,
  by shape and border rather than by colour. No API change: the variants and props are the same.
- 8abc9e8: New `CopyButton` (D50): copies a text (`value`) with one press — a click, Enter or Space — and says whether it was copied. For two seconds the copy icon turns into a check and the label into `copiedLabel`, announced from a polite live region that exists before it is needed; the button keeps its width, so nothing beside it moves. Pressing it again copies again; a new `value` ends the confirmation at once. Where the browser refuses the Clipboard API (a permission, an `<iframe>` without `clipboard-write`, a page that is not secure) it copies the selection the older way; only if that fails too, a popover next to the button says `failedLabel`, explains how to copy it by hand (`manualCopyHint`) and holds the text in a read-only field, focused and selected; Escape returns the focus to the button, and `onCopyError` receives the failure for the application to report. `onCopy` says it copied. It is a `Button` (`secondary` by default, every `intent` and `size`), or, without children, an icon-only `IconButton` (`ghost`) named by the required `aria-label`. Pharos puts no text in it: the label, `copiedLabel`, `failedLabel` and `manualCopyHint` are required and come from the application, localised. To let the person see what is copied, put the text in a read-only `Input` beside it. Works at 320 px. Also at `@code-sherpas/pharos-react/CopyButton`. Adds `neverthrow` as a dependency.
- 8a0cec6: New `Stat`, `StatValue`, `StatLabel` and `StatGroup` (D49): a quantity that means something, shown so the eye finds it without reading — the figure large, semibold and in tabular digits, and what it counts under it, at body size. Use it for the counts a person looks for or compares, instead of a number inside a sentence or a label and value of the same weight. Several that answer one question go in a `StatGroup`, a list (`<ul>`) in a row that wraps, named by the sentence that says what is counted (`aria-label` or `aria-labelledby`, required by its type). A `Stat` can lead to what it counts: `render={<a href="…" />}` (or a router link, or a `<button>`) makes the whole `Stat` the control, named by the figure and what it counts, seablue with its label underlined and Pharos's focus ring; inside a `StatGroup` it sits in its list item. The figure comes before the label in the DOM, as on screen, a word apart, so it reads as one ("5 lessons"). Pharos puts no text and formats no number: the application formats the figure for its locale and writes what it counts as a message whose plural follows the figure. No box; it wraps down to 320 px and mirrors right to left. Also at `@code-sherpas/pharos-react/Stat`.

### Patch Changes

- 04df567: Dialog, AlertDialog, Sheet and SidePanel: a layer that opens, or moves the focus, to a control in its
  pinned header or footer keeps its content where it was in Safari too. WebKit scrolls the content
  to where a sticky edge lies in the flow, and it could do so a frame after the layer had put it
  back, so a Dialog that opened with the focus on its footer's button sometimes showed the end of its
  text instead of its start. For a few frames after such a focus, and until the opening motion ends,
  a scroll the browser makes on its own is undone. The person's scroll (a wheel, a touch, a key or a
  press) and a script's (through the panel's `scrollTop`, `scrollTo`, `scroll` or `scrollBy`) end
  that and are left where they land, as before. No API change.

## 7.1.0

### Minor Changes

- bd94bec: Dialog, AlertDialog, Sheet and SidePanel: their padding is public, as CSS custom properties that Pharos only reads — `--pharos-dialog-padding-inline` and `--pharos-dialog-padding-block`, and the same for `alert-dialog`, `sheet` and `side-panel` (SidePanel in both forms). Unset, they are `spacing.6`, as before. Set them on the panel (`className` or `style`) or on an ancestor such as `:root`, to a spacing token: `var(--pharos-spacing-4)` for a phone's full-screen form, `0px` for content that paints itself to the edges. Pharos never declares them, so your declaration wins in any cascade layer, with no `!important`. The panel's padding, its pinned header and footer, the room before a header or after a footer, and the edge shadows all derive from that one value plus the system's area on each edge, so they always span exactly the panel's width. Until now a panel given another padding through its `className` had edge shadows wider than itself (since 6.0.0) and scrolled sideways: 8 px with 16 px of padding, 24 px with none. Setting the panel's `padding` itself is not supported: use the properties. No visual change for a layer that keeps the default padding.

## 7.0.1

### Patch Changes

- 7f1de01: DropdownMenu, Select and Combobox: with the mouse resting where the menu or the list opens, and not moved since, the option reached with the arrow keys keeps the highlight (and, in a menu or a Select, the focus) in Safari also when Safari is busy. Before, a busy Safari could send its `mousemove` for the option the scroll brought under the still mouse before the frame that carries the `scroll` event; Pharos only knew the list had scrolled from that event, took the move for a real one, and the highlight and the focus jumped to the option under the mouse, so Enter chose that option. Now Pharos also reads where the list and the page are scrolled to, compared with where they were when it opened, so it knows the content moved before the event arrives. With `@base-ui/react` 1.7 or later Base UI already ignores that move in Safari; this fixes it for 1.6, which the peer range still admits. A real move of the mouse still takes the highlight. No API change.

## 7.0.0

### Major Changes

- b9b7be5: The lowest versions of its peers Pharos works with are now React 19 and Base UI 1.6: `peerDependencies` asks for `react` and `react-dom` `>=19` (it said `>=18`) and `@base-ui/react` `^1.6.0` (it said `^1.4.1`). Pharos is now also tested with exactly those lowest versions, not only with the latest.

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

### Patch Changes

- 4dab699: Dialog, AlertDialog, Sheet and SidePanel (both forms): in a low window, while the header and the footer stay pinned and only the content between them scrolls, a control that takes the focus from the keyboard, from the panel opening or from a script now lands in the same place in every browser, wholly between them and exactly `--pharos-spacing-4` (16px) away from them: the room 6.0.0 gave a focused control so that its focus ring stays clear of the edge shadow, now the same in Chromium, WebKit and Firefox. A control that fits between them but not with all that room gets what room there is, shared above and below; one taller than the content area shows its top. A control in the pinned header or footer, always in view, no longer moves the content.

  Before, in 6.0.0, each browser revealed the control its own way: Chromium and Firefox centred it in the content, or stopped at its end, Firefox rounding the position its own way; Safari aligned it to the room, but when the panel had not finished measuring itself as it took the focus, against a header and footer smaller than they ended up, so closer to them than the room; and Safari scrolled the content when the focus went to a button in the pinned footer. Now the panel places the control itself in the next frame, after the browser's own scroll and before the paint, from where the content was before the focus moved; and again when the header or the footer change size while the control is in sight, moving only the content between them; and once more when the panel's opening motion ends, if the control was placed while it still moved and nothing has moved it since (Safari measures a running slide or scale afresh at every read, so a Sheet sliding up from the bottom could leave its initial focus up to 3px short of the room). When the panel itself gets shorter (an on-screen keyboard), the focused field is still kept clear of the header and the footer by the browser, as before. A script that focuses a control inside such a panel and wants the content elsewhere sets that scroll after the next frame: a scroll it makes in the same frame as the focus is replaced.

  Deliberate visual change, no API change.

- 306cdb5: Select and Combobox: with the mouse resting over a list that scrolls, the option reached with the arrow keys keeps the highlight (and, in a Select, the focus) in Safari too. Before, when the options scrolled under the still mouse, Safari sent a `mousemove` to the option now under it and the highlight jumped there, so Enter chose that option instead of the one reached with the keys. Now the mouse takes the highlight only when it really moves, as in Chrome and Firefox, and as the DropdownMenu already does. The option's own `onMouseMove` still gets every move. No API change.
- 1051c48: DropdownMenu: with the mouse resting over a menu that scrolls, the option reached with the arrow keys keeps the highlight and the focus in Safari too. Before, when the rows scrolled under the still mouse, Safari sent a `mousemove` to the row now under it and the highlight jumped there, so Enter chose that row instead of the one reached with the keys. Now the mouse takes the highlight only when it really moves, as in Chrome and Firefox. The row's own `onMouseMove` still gets every move. No API change.
- a4b4345: Dialog, AlertDialog, Sheet and SidePanel (both forms): in a low window, while the header and the footer stay pinned and only the content between them scrolls, a control that takes the focus because a pointer pressed it — a click, a tap, or a press on the label that holds it — is left where it is, even when part of it is under the header or the footer. It is already in sight under the pointer; before, the panel moved the content to bring it clear of the edges right as the press began (in 6.0.0 when the focus arrived, with the browser's `scrollIntoView`), so what was pressed could slide away from the pointer, the press end on something else and the click be lost. Every other focus is still placed clear of the edges, `--pharos-spacing-4` (16px) from them: the keyboard's (Tab, Shift+Tab), a layer's initial focus when it opens, however it was opened, and a script's `focus()`, including one a click handler makes to move the focus to another control, and the focus a label hands to a control it names elsewhere (`for`), which may be out of sight. No API change.

## 6.0.0

### Major Changes

- 5dcf35f: Requires `@code-sherpas/pharos-tokens` `^1.4.1` (was `^1.3.0`): `ScrollArea` reads the scroll-edge shadows that pharos-tokens publishes since 1.4.0 (`shadow.scroll-edge-top` and `shadow.scroll-edge-bottom`, decision D44), with the visible value 1.4.1 gives them (`0 ±6px 8px -4px rgb(0 0 0 / 0.16)`). This peer bump is the only breaking change: no component, prop or variant changes. Install pharos-tokens 1.4.1 alongside this release: `pnpm add @code-sherpas/pharos-react@^6 @code-sherpas/pharos-tokens@^1.4.1`.

  Add `ScrollArea`: a zone of limited height whose content scrolls inside it, which shows without the person having to try that there is more content, and on which side. Deep import `@code-sherpas/pharos-react/ScrollArea`.

  - The system's scrollbar is never hidden nor replaced: it shows whenever the person's system shows it.
  - A shadow marks each edge past which content remains, only while some does; it fades in by its opacity, nothing moves, and it lets clicks through.
  - While its content overflows (taller, or only wider, than the zone), the zone is a `role="region"` named by the consumer — `aria-label` or `aria-labelledby`, required by the type — that Tab reaches (`tabindex="0"`) with a visible focus ring, and that the arrows, Page Up, Page Down, Home and End scroll. While its content fits it is a plain `div`; if it stops overflowing while it holds the focus, it stays reachable until the focus leaves.
  - A control focused near an edge is scrolled clear of the shadow, its focus ring included (`scroll-padding` of `spacing.4`: the shadow reaches 10px into the zone, the ring 4px around the control; WCAG 2.4.11).
  - `data-pharos-scrollable`, `data-pharos-overflow-top` and `data-pharos-overflow-bottom` on the scrolling element (`data-pharos-slot="scroll-area-viewport"`) say where content remains; measured again when it scrolls or when it or its content change size.
  - When content arrives — entries added, or one that grows — the zone is measured again even though it keeps its size, and it never moves the person: at the end, the bottom shadow appears; further up, it stays; and a zone that starts to overflow becomes the reachable, named region. Following the end as content arrives is the application's, through `ref`.
  - Its height is the consumer's: `className` and `style` go to the root. Every other prop goes to the scrolling element — `ref` (to scroll it from code), `id`, `onScroll`, `aria-describedby`, `data-*`.

### Minor Changes

- 8633c15: **Deliberate visual change** in `Dialog`, `AlertDialog`, `Sheet` and `SidePanel` (both forms): while their body scrolls, the line that set the pinned header and footer apart on both edges is gone. In its place, the same edge shadow as `ScrollArea`'s marks each side past which content remains, and only that side: under the header while some content lies above, over the footer while some lies below; on the panel's own edge where nothing is pinned there (no header or footer, or a panel too low to pin them). It fades in by its opacity, nothing moves, it lets clicks through and it is not announced. The `Dialog` at full screen (below `breakpoint.compact`) follows the same rule: it no longer draws the line whether or not it scrolls, so a full-screen dialog that does not scroll shows nothing between its header, body and footer.

  - `data-pharos-scrollable` keeps its meaning. The panel (SidePanel inline: its body, `data-pharos-slot="side-panel-body"`) now also carries `data-pharos-overflow-top` and `data-pharos-overflow-bottom`, the same attributes and the same measure as `ScrollArea`, measured again whenever it scrolls.
  - The shadows are two `aria-hidden` elements, `data-pharos-slot="scroll-edge-shadow"` with `data-pharos-edge="top|bottom"`, rendered first and last inside the element that scrolls. They take no room in the layout and never carry `hidden`, so a consumer's reset that hides `[hidden]` (Tailwind's preflight, Bootstrap's reboot) cannot hide them; a consumer's own `:first-child` / `:last-child` selectors on the panel's children no longer match the header or the footer.
  - A control that takes the focus is kept clear of the shadow too (WCAG 2.4.11): the room between it and a pinned header or footer — or the panel's own edge, in a layer without them or while nothing is pinned — grows from `spacing.1` to `spacing.4`: the shadow reaches 10px past the edge and the focus ring 4px around the control, so the ring ends clear of the shadow. A control that fits between them, but not with that room on both sides, is kept wholly between them with the room there is shared above and below.

## 5.3.6

### Patch Changes

- ab842c7: Layers that reach an edge of the screen keep their content out of the areas a phone's system takes there: an iPhone's home bar at the bottom, its island or notch at the top, and the sides when it is turned. On an iPhone, the actions of a bottom `Sheet`'s `SheetFooter` now sit above the home bar instead of under it, with the footer still pinned. No new prop or token.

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

## 5.3.5

### Patch Changes

- bac893f: `SidePanel` beside the content (its inline form, from 64rem up): in a low window the title and the actions stay in view. A deliberate visual change, with no height breakpoint and no new token or prop; the modal form has had it since 5.3.3.

  - `SidePanelHeader` stays at the top of the panel and `SidePanelFooter` at the bottom, and only the content between them scrolls. Until now the whole panel body scrolled, so in a small laptop window (1038×485) the title scrolled away and the actions were only reached at the end.
  - The panel's body is as tall as the part of the viewport below where it starts. Before, it was as tall as the whole viewport, so under an app's top bar its bottom, footer included, was below the window until the page was scrolled. It still sticks to the top of the window while the content beside it scrolls the page, which it does on its own.
  - The scrolling element is the panel's body, now marked `data-pharos-slot="side-panel-body"`. While its content scrolls it carries `data-pharos-scrollable`, and a rule sets the pinned header and footer apart from it; with room to spare it looks exactly as before.
  - A control that takes the focus, opening the panel included, is scrolled clear of the pinned header and footer, its focus ring included (WCAG 2.4.11).
  - When the header and the footer together would leave the content less than 3rem (`spacing.12`), nothing is pinned and the whole body scrolls, as before, so all of it stays reachable (the body carries `data-pharos-unpinned`). The same rule as `Sheet`, `Dialog` and `AlertDialog`.
  - Crossing the breakpoint while open still turns it into the modal `Sheet`, which keeps all of this, and back.
  - Like the modal form, a single-class `className` on `SidePanelHeader` / `SidePanelFooter` no longer overrides their `position`, padding, `margin-inline` or background in the inline form either; overriding needs a more specific selector.

## 5.3.4

### Patch Changes

- ae655c5: `Sheet`, `SidePanel` in its modal form, `Dialog` and `AlertDialog`: when something comes before the header — a step indicator, a badge — or after the footer, the pinned header and footer now stick to the panel's very edges. Until this release the panel kept its padding above that header (and below that footer), so in a low window (844×390, 1038×485, 320×256) the pinned header stuck 24px below the panel's top edge: the scrolling content showed through that strip above the title, and a field that took the focus could end up partly under the header, because the scroll padding did not count the strip (WCAG 2.4.11).

  - While it has a header, the panel has no top padding, and while it has a footer, no bottom padding, wherever they are. What comes before the header (after the footer) keeps the room the padding gave it, so with room to spare everything sits exactly where it did.
  - Pinned after something else, the header owns the gap above it, painted, so the title has room above it and nothing scrolls into view over it; the same for the footer at the bottom. The scroll padding is the header's (footer's) size again, so a control that takes the focus is scrolled wholly clear of them.
  - "First" and "last" skip what renders nothing: a `<form>` that starts with an `<input type="hidden">` (a CSRF token, a server action's id) still has its header first. A header first in a layout `<div>` inside that form counts as first too.
  - With something before it, a header nested deeper than a direct child of the panel (or first in one of its children) gets 16px above its title, added to the consumer's own spacing; a consumer's own `padding-top` on a header with something before it is no longer kept there.
  - A header that comes first and a footer that comes last (in the panel, in its first and last child, such as a `<form>`, or one level further) look and behave as before, and so do a Sheet without a header or a footer, the 3rem rule (`data-pharos-unpinned`) and `SidePanel`'s inline form.

## 5.3.3

### Patch Changes

- e44ba0b: `Sheet` and `SidePanel` in its modal form: in a low window the title and the actions stay in view. A deliberate visual change, on all four sides of the Sheet, for every height, with no height breakpoint and no new token or prop.

  - `SheetHeader` stays at the top of the panel and `SheetFooter` at the bottom, whichever side the Sheet opens from (`top`, `right`, `bottom`, `left`). Only the content between them scrolls. Until now the whole panel scrolled, so on a phone turned sideways (844×390) or in a small laptop window (1038×485) the title scrolled away and the actions were only reached at the end.
  - `SidePanel` gets the same below its breakpoint (64rem), where it opens as the modal Sheet: `SidePanelHeader` and `SidePanelFooter` stay in view. Its inline form, beside the content, does not change.
  - While the content scrolls, a rule sets the pinned header and footer apart from it (the panel carries `data-pharos-scrollable`). With room to spare nothing scrolls and the panel looks exactly as before. A Sheet without a header or a footer keeps the same padding and layout; the only difference is a scroll padding of `spacing.1` at its top and bottom, which keeps a focused control's ring clear of the panel's edges.
  - Header and footer take over the panel's top and bottom padding only when they come first and last — in the panel, or in its first and last child, such as a `<form>` that holds the header, the fields and the footer. Something placed before the header, or after the footer, keeps the panel's padding. `Dialog` and `AlertDialog` follow the same rule now: until this release a header nested anywhere further down took over the padding too.
  - A control that takes the focus is scrolled clear of the pinned header and footer, its focus ring included (WCAG 2.4.11), and wholly into view when it fits there.
  - When the header and the footer together would leave the content less than 3rem (`spacing.12`) — at 400 % zoom (320×256), for instance — nothing is pinned and the whole panel scrolls, as before, so all of its content stays reachable (the panel carries `data-pharos-unpinned`). The same rule as `Dialog` and `AlertDialog` since 5.3.2.

## 5.3.2

### Patch Changes

- 4d59c53: `Dialog` and `AlertDialog`: in a low window the title and the actions stay in view. A deliberate visual change, for every height, with no height breakpoint and no new token or prop.

  - The header stays at the top of the panel and the footer at the bottom, in every form: the centered `Dialog`, the `AlertDialog`, and (as before) the full-screen `Dialog` below the compact width. Only the content between them scrolls. Until now, from 40rem up, the footer sat at the end of the content and was reached by scrolling the whole panel; on a phone turned sideways (844×390) or in a small laptop window the title scrolled away.
  - The centered panel stays centered: a low window does not make it full screen.
  - While the content scrolls, a rule sets the pinned header and footer apart from it (the panel carries `data-pharos-scrollable`). With room to spare nothing scrolls, and the panel looks exactly as before.
  - A control that takes the focus is scrolled clear of the pinned header and footer, its focus ring included (WCAG 2.4.11), and wholly into view when it fits there (for a textarea too, not just its caret).
  - When the header and the footer together would leave the content less than 3rem (`spacing.12`) — a long title and actions that wrap, at 400 % zoom (320×256), or a phone turned sideways with the keyboard open — nothing is pinned and the whole panel scrolls, as before, so all of its content stays reachable (the panel carries `data-pharos-unpinned`).

## 5.3.1

### Patch Changes

- b9e359e: `Dialog`: a dialog closed while the window crosses `breakpoint.compact` — a phone turned, a window narrowed during the closing motion — now finishes closing. Before, changing between centered and full screen turned the panel's transitions off for an instant, which cancelled the closing motion; Base UI waits for that motion to end before unmounting, so the dialog stayed mounted with its transparent backdrop over the page, taking every click until a reload. The form now changes without motion only while the dialog is open; a closing dialog finishes its closing motion in the new form. `AlertDialog`, `Sheet` and `SidePanel` did not have this problem.
- 704f086: `DropdownMenu` and `Popover` stay inside a low window — a phone held sideways, a small laptop window, 400 % zoom — and scroll their content instead of running off the screen. `DropdownMenuContent` and `PopoverContent` are never taller than the room between their trigger and the window's edge (Base UI's `--available-height`, as `Select` and `Combobox` already do) nor wider than the window (`--available-width`; `PopoverContent` keeps its `20rem` cap below that). The arrow keys still reach a menu's last option and bring it into view; a long popover is scrolled with the mouse wheel, Home / End, the arrow keys and Page Up / Page Down, and a control inside it scrolls into view, clear of the edge, when it takes focus. There is no height breakpoint and no new token: the limit is whatever room is left.

  When a popover opening above or below its trigger fits on neither side, it now stays on that axis and shrinks, like the menu, instead of jumping to the trigger's flank and covering what sits beside it (Base UI's `collisionAvoidance` with `fallbackAxisSide: 'none'`); a popover opening to the left or right keeps Base UI's default. With room to spare, the menu and the popover look and sit exactly as before.

## 5.3.0

### Minor Changes

- a64c0d6: Add `Breadcrumb`, for the inner screens of a section (the detail of an item, a step on it): it says where the person is inside the section and lets them go up a level. Parts follow shadcn on the ARIA APG breadcrumb pattern — `Breadcrumb`, `BreadcrumbList`, `BreadcrumbItem`, `BreadcrumbLink`, `BreadcrumbPage`, `BreadcrumbSeparator` — plus `BreadcrumbText`, also at the `@code-sherpas/pharos-react/Breadcrumb` subpath.

  `Breadcrumb` is a `<nav>` whose accessible name (`aria-label` or `aria-labelledby`) is required by its type, since Pharos puts no text of its own; `BreadcrumbList` is an `<ol>`. `BreadcrumbLink` is an `<a href>` in seablue (`primary-600`), underlined, with Pharos's shared focus ring, and takes `render` to become the application's router link. `BreadcrumbPage` is the current screen: plain text with `aria-current="page"`, not a link and not focusable (unlike shadcn, it carries no `role="link"`). `BreadcrumbText` is a level the person cannot open, shown as text in a regular weight so it is told apart from both a link and the current screen. `BreadcrumbSeparator` is a presentational item hidden from assistive technology, with Lucide's `chevron-right` mirrored in right-to-left text.

  Long names wrap onto more lines, inside a level and between levels, down to 320 px: nothing is truncated and there is no `BreadcrumbEllipsis`. Every level is at least 24 px tall.

## 5.2.1

### Patch Changes

- 9eab3a9: Button: `intent="secondary"` is now the same size as every other intent. Its 1px border used to add to the size, so a secondary Button was 2px taller (34 instead of 32 in `sm`, 50 instead of 48 in `lg`) and 2px wider than a ghost or primary one with the same label, and a row mixing intents was uneven. The border now comes off the padding, keeping the 32 / 40 / 48 grid for every intent. Deliberate visual change: a secondary Button `sm` or `lg` is 2px shorter, and every secondary Button 2px narrower.

## 5.2.0

### Minor Changes

- 169fbbc: Add `AlertAction` (shadcn's name), the part of `Alert` that holds what the person can do about it, such as «Retry»: one or more Pharos `Button`s after `AlertDescription`, in a row that wraps, under the text and in reading and focus order (not in a corner). It is a `div` marked `data-pharos-slot="alert-action"`, with its `AlertActionProps` type, from the barrel and from the `@code-sherpas/pharos-react/Alert` subpath. A bare `Button` after the description keeps working as before.

  To tell the person that a retry failed again, keep the same `Alert` on screen and change its text (for example, how many attempts failed): the change is seen, and announced in the same live region, and the focused button keeps the focus. Remounting the alert would announce it too, but would lose the focus with the button. Say a retry in progress outside the alert, in a polite status, so only the failure interrupts.

## 5.1.0

### Minor Changes

- 9548aec: `Dialog` below `breakpoint.compact` now follows the visual viewport, the part of the page the browser shows. With the on-screen keyboard open, which on iOS Safari and on Chrome for Android covers the window without resizing it, the full-screen panel is as tall as what the keyboard leaves: `DialogFooter` sits right above the keyboard, so «Save» and «Cancel» are reachable without closing it, and the focused field is scrolled into the body that is left, clear of the pinned header and footer. When the keyboard closes the panel takes the whole height back. It also moves with the visual viewport when the browser scrolls it to show a field. A pinch zoom is left to magnify the panel, not refit it.

  From `breakpoint.compact` up (a phone turned sideways, a tablet) the centered panel is centred in the visual viewport and no taller than it, so the keyboard does not cover its footer either, and the focused field is scrolled into view the same way. With no on-screen keyboard the visual viewport is the window, so on a desktop the panel is where it was. `AlertDialog` is unchanged: it shares the styles, not `DialogContent`, and a confirmation takes no typing. No API change.

  A field of the consumer's own with a font smaller than 16px makes iOS Safari zoom in when it takes the focus; the panel then stops following the keyboard (a zoomed visual viewport is left to magnify). Pharos's `Input`, `Textarea` and `Combobox` use 16px on a coarse pointer to avoid it; a consumer's own fields need the same.

## 5.0.0

### Major Changes

- 5f928ef: Requires `@code-sherpas/pharos-tokens` `^1.3.0` (was `^1.2.0`): the side bar of a `warning` `Alert` uses `semantic.warning.border`, the amber that pharos-tokens 1.3.0 publishes for borders and bars, which clears WCAG 3:1 non-text contrast where `semantic.warning.fg` does not. Nothing else changes. Install pharos-tokens 1.3.0 alongside this release: `pnpm add @code-sherpas/pharos-react@^5 @code-sherpas/pharos-tokens@^1.3`.

### Minor Changes

- 5f928ef: Add `Alert`, an inline notice for something the person has to read inside a page, a form or a dialog, which stays for as long as it is true: `Alert`, `AlertTitle` and `AlertDescription`, also at the `@code-sherpas/pharos-react/Alert` subpath. Not a `Toast` (it does not go away on its own and has no close button) and not a `Dialog` (it does not interrupt).

  `variant` is `default`, `info`, `success`, `warning` or `destructive`, the values of `Toast` and `Badge`, mirrored on `data-pharos-variant`. Every variant but `default` carries the same icon as `Toast`, and each has a side bar of its tone on the inline-start edge, so the tone never rests on colour alone; the text keeps the normal text colour. The `warning` bar and the fill of its triangle use `semantic.warning.border` from `@code-sherpas/pharos-tokens` 1.3.0 (3.69:1 on the card), so the icon that tells a warning from a note reaches 3:1 too.

  `warning` and `destructive` are `role="alert"`; `default`, `info` and `success` are `role="status"`. An `Alert` mounted after the page has loaded renders everything at once, at its final size, but keeps its content `visibility: hidden` for two frames and then shows it, so screen readers announce it as text arriving in a live region they already know; during those two frames nothing inside it can take focus. One rendered on the server is shown at once, found by reading the page, and hydrates without a change. New text in an `Alert` on screen is announced in the same region; changing `variant` from a `status` tone to an `alert` one (or back) mounts it anew, children included, and announces it with the new urgency.

  Pharos puts no text in it. `AlertTitle` is a `div`; `render={<h3 />}` (or any level) makes it the heading its place needs. An action, such as a `Button`, goes after `AlertDescription`.

## 4.0.0

### Major Changes

- 7362eb3: Requires `@code-sherpas/pharos-tokens` `^1.2.0` (was `^1.1.0`): `Dialog` reads the compact breakpoint that pharos-tokens 1.2.0 publishes (`breakpoint.compact`, 40rem; decision D32). This peer bump is the only breaking change: no component, prop or variant changes. Install pharos-tokens 1.2.0 alongside this release: `pnpm add @code-sherpas/pharos-react@^4 @code-sherpas/pharos-tokens@^1.2`.

  `Dialog` fills the screen below the compact width (a phone): no margin, no radius and no shadow, `DialogHeader` pinned at the top and `DialogFooter` at the bottom, and only what lies between them scrolls. A field the keyboard reaches under the pinned header or footer is scrolled clear of them (WCAG 2.4.11). From the breakpoint up it is the centered panel it was in 3.2.1, unchanged. The component reads the breakpoint with `matchMedia` and mirrors the form on `data-pharos-mode` (`centered` or `fullscreen`) on `DialogContent`; crossing the breakpoint with the dialog open, by turning the phone or resizing the window, only restyles the same panel, so what was typed and the focus stay. The modal contract is the same in both forms: focus moves in on open, Escape closes, and focus returns to what opened it. On the server it renders the centered form, and the browser corrects it after hydration. `AlertDialog` is not affected: a confirmation stays centered at every width.

## 3.2.1

### Patch Changes

- 72fe3af: `SidePanel` no longer stops a streamed page from hydrating. On a screen below `breakpoint.panel`, and on any screen with the panel open from the first render, switching to the modal form or registering the title changed the root's context while the page hydrated; React then rendered every Suspense boundary inside the panel's root that was still waiting for its HTML in the browser, so for an instant the page was in the DOM twice (the browser's copy and the server's hidden one). The mode is now read by the parts that need it, and the title and description register with `SidePanelContent`, so the root's context stays the same through hydration. No API change. `SidePanelTitle` and `SidePanelDescription` name and describe the surface they are in, so they belong inside `SidePanelContent`, as documented; outside it they now throw an error that says so, instead of labelling the panel from elsewhere.

  `examples/next-rsc` gains a page that streams beside a `SidePanel`, checked on a phone and on a desktop.

## 3.2.0

### Minor Changes

- 671e3e0: `TreeViewItem` takes an optional `textValue`: the text typing is matched against when the label starts with something that is not the name, such as a level badge. Typing then moves by names, not by levels, and the label stays the accessible name (WCAG 2.5.3). Without it, typing matches the label's text, as before.

  The TreeView documentation now says why axe's `label-content-name-mismatch` flags open branches and items with a description, why that is a false positive, and the selector that keeps the rule running on everything else.

## 3.1.1

### Patch Changes

- 8073aab: Dialog, AlertDialog and Sheet: the footer's actions wrap onto further rows when they do not fit side by side (320px, 200% zoom, labels that say what they do), still at the end and in DOM order, instead of running off the edge (WCAG 1.4.10). Button: a label wider than its whole container wraps between words inside a Button that is never wider than the container; heights become minimums (one line keeps 32 / 40 / 48). In a row a Button still does not shrink. No API change.

## 3.1.0

### Minor Changes

- da52021: Add `TreeView` (ARIA APG Tree View): show a hierarchy, open and close its branches, walk it with the keyboard and a screen reader, and choose an item. Parts: `TreeView`, `TreeViewItem`, `TreeViewItemLabel`, `TreeViewItemDescription`, `TreeViewGroup`; deep import `@code-sherpas/pharos-react/TreeView`.

  - Open branches (`expanded` / `defaultExpanded` / `onExpandedChange`) and the chosen item (`value` / `defaultValue` / `onValueChange`, `aria-selected`), each controlled or not. Choosing does not follow focus; `onValueChange` is called on every choice, also of the item already chosen.
  - Keyboard: ↓ ↑, → ← (mirrored right to left), Home, End, Enter and Space choose, `*` opens the sibling branches, typeahead ignoring case and accents. One tab stop: the chosen item, else the one focused last, else the first.
  - `disabled` items (`aria-disabled`) stay visible, focusable and openable but cannot be chosen; `TreeViewItemDescription` says why.
  - Names wrap, never truncated, so a five-level tree reads at 320px and at 200% zoom. No new tokens.

## 3.0.2

### Patch Changes

- 6839aff: `SidePanel` no longer puts the content beside it inside a dialog. A `Sheet`, `Dialog` or `AlertDialog` opened from that content (the report next to the panel) now dims the page with its own backdrop, as on any other page; before, it blocked the page without dimming it, on wide and narrow screens, with the panel open or closed. Only the modal form of `SidePanelContent` is a dialog now. One open state, focus in and back, Escape, and the switch of form at the panel breakpoint (the modal form still slides in when the window narrows) behave as before. A `SheetTrigger` or `SheetClose` placed in that content outside a `<Sheet>` of its own used to attach, unsupported, to the panel's hidden one; it now needs its own `<Sheet>`, like anywhere else.

## 3.0.1

### Patch Changes

- bcf1c5c: `Sheet` respects `prefers-reduced-motion`: with `reduce`, the panel no longer slides in or out from its edge, on any `side`. It opens and closes in place; the backdrop keeps its opacity fade. `SidePanel`'s modal form, which is a `Sheet`, gets the same behaviour from `Sheet` itself, so its own duplicate rule is gone; nothing changes for it on screen.

## 3.0.0

### Major Changes

- f482f04: Requires `@code-sherpas/pharos-tokens` `^1.1.0` (was `^1.0.0`): `SidePanel` reads the panel width and the panel breakpoint that pharos-tokens 1.1.0 publishes (decision D32), and `Sheet` now takes its left and right width from the same `--pharos-width-panel` token instead of a fixed `24rem`. Its value is `24rem`, so nothing changes on screen. Install pharos-tokens 1.1.0 alongside this release: `pnpm add @code-sherpas/pharos-react@^3 @code-sherpas/pharos-tokens@^1.1`.

### Minor Changes

- f482f04: Add `SidePanel`, a contextual side panel for a task done beside the content, such as a form next to the report it acts on: `SidePanel`, `SidePanelTrigger`, `SidePanelContent`, `SidePanelHeader`, `SidePanelTitle`, `SidePanelDescription`, `SidePanelFooter` and `SidePanelClose`, also at the `@code-sherpas/pharos-react/SidePanel` subpath.

  From the panel breakpoint of pharos-tokens (`breakpoint.panel`, 64rem) up, `SidePanelContent` sits **inline**: an `<aside>` placed as a sibling of the content in your flex or grid row, which grows to the panel width and narrows it. It is a complementary landmark named by `SidePanelTitle`, with no backdrop, no focus trap and no scroll lock: the content beside it stays usable, and neither a click outside nor tabbing out closes it. Below the breakpoint the same panel opens as the modal `Sheet`. One API and one open state (`open` / `onOpenChange` / `defaultOpen`); the component reads the breakpoint with `matchMedia`, and if the window crosses it with the panel open, the panel stays open, changes form and keeps focus inside.

  In both forms, opening moves focus into the panel (its first focusable element, or `initialFocus` on `SidePanelContent`); Escape with focus inside closes it, after closing any layer opened inside first, such as a `Select`; closing returns focus to what opened it — `SidePanelTrigger`, which exposes `aria-expanded` and `aria-controls`, or the control of your page that opened a controlled panel. `side` is `right` (default) or `left`, mirrored on `data-pharos-side`; `data-pharos-mode` says `inline` or `modal`. With `prefers-reduced-motion: reduce` the panel neither grows nor slides, in either form. Closed, its content unmounts, like `Sheet`'s: keep what was typed in your own state if it must survive closing or a change of form. On the server it renders the inline form, and the browser corrects it after hydration without a mismatch.

## 2.4.0

### Minor Changes

- 3a2650a: `AlertDialog` gains `pending`, for confirmations whose operation takes time. While it is `true`, nothing closes the confirmation (Escape, Cancel, Action: `onOpenChange` is not called with `false`), `AlertDialogAction` is `aria-disabled` — still focusable, ignoring presses so the operation cannot start twice — with a Spinner hidden from screen readers, `AlertDialogCancel` is `aria-disabled`, and the panel carries `aria-busy`. `AlertDialogAction` now stays open when its `onClick` calls `event.preventDefault()`. The asynchronous pattern: control `open`, call `preventDefault()` and set `pending` in Action's `onClick`, then clear `pending` and close when the operation ends, or keep it open with an error if it fails. Pharos adds no text: the progress message (`role="status"`) and the error with its retry (`role="alert"`) are composed inside the content. Without `pending` nothing changes.

## 2.3.0

### Minor Changes

- 86f3e9f: Add `AlertDialog`, the confirmation atom (shadcn contract over Base UI's AlertDialog): `AlertDialog`, `AlertDialogTrigger`, `AlertDialogContent`, `AlertDialogHeader`, `AlertDialogTitle`, `AlertDialogDescription`, `AlertDialogFooter`, `AlertDialogAction` and `AlertDialogCancel`, also at the `@code-sherpas/pharos-react/AlertDialog` subpath. It is a modal `role="alertdialog"` named by its title and described by its description; focus starts on `AlertDialogCancel` (`initialFocus` on `AlertDialogContent` moves it); a click outside does nothing; Escape and Cancel close and reach `onOpenChange(false)`; `AlertDialogAction` confirms and closes. Action and Cancel are Buttons and accept `intent` and `size` (Action defaults to `primary`, Cancel to `secondary`; use `intent="destructive"` on the action for a deletion). Same look as `Dialog`, no new tokens.

## 2.2.0

### Minor Changes

- c2baf46: `SelectTrigger` accepts `render` to open a `Select` from another control, such as an icon-only picker: `<SelectTrigger render={<IconButton aria-label="Language: English" />}><LanguagesIcon /></SelectTrigger>`. The trigger becomes the rendered control and keeps the select semantics (`role="combobox"`, keyboard, focus return), but without the field chrome or the chevron; the rendered control's own size governs. Without `render`, `SelectTrigger` is unchanged.

## 2.1.1

### Patch Changes

- fb5970e: The `Select` list is now at least as wide as its trigger and grows with its options, up to the width available on screen, instead of measuring exactly the trigger's width. A narrow trigger, such as a filter pill as wide as its value, no longer breaks short options like «Any date» onto two lines. A form `Select`, whose trigger fills the field, looks the same unless an option is wider than the field: its list now widens to fit it. Only an option wider than the screen allows still wraps. `Combobox` is unchanged.

## 2.1.0

### Minor Changes

- 628c1df: Adds `LanguagesIcon`, the first public icon: Lucide's `languages` drawing as an inline SVG, from the barrel or from `@code-sherpas/pharos-react/LanguagesIcon`. It renders in a Server Component and does not need `lucide-react`. It is `1em` in size and uses `currentColor`, so it follows the surrounding text. It is `aria-hidden` by default, because it usually sits next to text or inside a control that already has a name, such as `IconButton`; pass `label` when it stands alone and it becomes `role="img"` with that accessible name. Carries `data-pharos-icon="languages"`.

  The package now ships `THIRD-PARTY-NOTICES.md` with Lucide's licence. It also covers the Lucide paths that `Select` and `Checkbox` already inlined, which until now shipped without the notice.

## 2.0.1

### Patch Changes

- b28482c: `@code-sherpas/pharos-react/styles.css` now ships type declarations (a `types` condition pointing to an empty `styles.css.d.ts`). Its side-effect import type-checks with `noUncheckedSideEffectImports` (on by default since TypeScript 6) even without a bundler's `declare module '*.css'`, for example in a plain `tsc` check.
- 069f9da: The published `package.json` no longer declares `engines.pnpm: "10.33.0"`. It told consumers the package installs only with that exact pnpm, which was never true. It was meant for this repository's contributors, and `packageManager` already pins it for them. `engines.node` (`>=22`) is unchanged.

## 2.0.0

### Major Changes

- 6e8766b: Requires `@code-sherpas/pharos-tokens` `^1.0.0` (was `^0.8.0`). pharos-tokens 1.0.0 removes the tokens deprecated since 0.6.0 and 0.8.0 — the `--pharos-z-*` layers from before decision D29 and `--pharos-type-lesson-title-*` — which no component used. Components are unchanged; install pharos-tokens 1.0.0 alongside this release.

## 1.1.1

### Patch Changes

- fc48d8f: The package no longer ships `RULES.md`: the rules for consumers now live in Notion (decision D27), linked from the README. Components and exports are unchanged.

## 1.1.0

### Minor Changes

- 5f4b5be: `Badge` gains the brand variants `accent` (solid `accent-terracotta-700`, white text) and `accent-soft` (`accent-terracotta-50` tint, `accent-terracotta-700` text), as the artifact «Pharos» has them (decision D25). They mark content identity — a module, a topic, a category — and never an action, a selection or a system state, which stay blue or semantic. `700` and not the `600` base because white on `600` is 4.04:1 and fails AA at 12px.
- 238145b: New `ToggleGroup` + `ToggleGroupItem` (decision D25): two to five options side by side, where choosing one changes what the view shows at once — a list shown as List / Grid. The artifact «Pharos» calls it SegmentedControl; Pharos uses shadcn's canonical name. It wraps Base UI's `ToggleGroup`: a `role="group"` of `aria-pressed` buttons, one tab stop, arrow keys to move, Enter or Space to press. In single mode one item always stays pressed; `multiple` allows any number, none included. `size` is `sm` (32px) or `md` (40px, default). The look is the artifact's: a `paper-200` rail with the pressed segment lifted in white. Like Base UI, the value is an array: `value={[view]}` and `onValueChange={(v) => setView(v[0])}`.

### Patch Changes

- aed4687: `Switch` paints its off track in the warm `paper-300`, the fill `pharos-tokens` reserves for it, as the artifact «Pharos» does; hovering it shows `neutral-300`. It was `neutral-300`, with `neutral-400` on hover. The on track, the thumb and the focus ring do not change.

## 1.0.3

### Patch Changes

- c7ae780: `aria-disabled="true"` on `Button` and `IconButton` is now visual only: they look disabled (opacity 0.5, `not-allowed` cursor, no hover or pressed change), stay focusable, and a press still reaches `onClick`. 1.0.2 also ignored the press and blocked the pointer, which broke consumers that use the state to say why an action is unavailable when it is pressed. Whoever renders the button decides what a press does: nothing while a request travels (leave `onClick` out), or explaining why.

## 1.0.2

### Patch Changes

- 820eeb3: `Button` and `IconButton` support being disabled the focusable way (ARIA APG): with `aria-disabled="true"` they look exactly like `disabled` (opacity 0.5, no hover, `not-allowed` cursor) but keep their place in the tab order, so a button that turns busy while it has focus does not drop a keyboard user on `<body>`. A press from the keyboard is ignored: `onClick` is not called and, rendered as a link, it does not navigate.

## 1.0.1

### Patch Changes

- a8a2226: The primary button is seablue (decision D24). `Button` and `IconButton` with `intent="primary"` now fill with `--pharos-color-primary-600` instead of `neutral-900`, with `primary-700` on hover and `primary-800` when pressed. Blue is the colour of every interaction in Pharos, and the primary action is the one blue anchor of a view; white on `primary-600` is about 6.6:1. The focus ring stays `primary-600`, set apart by its white halo. This is a deliberate visual change: every primary action in an app turns from near-black to blue.

## 1.0.0

### Major Changes

- 195c5b1: pharos-react now requires `@code-sherpas/pharos-tokens` 0.8 or later (the peer range goes from `^0.4.0` to `^0.8.0`). Upgrade pharos-tokens together with pharos-react: `pnpm add @code-sherpas/pharos-react@^1 @code-sherpas/pharos-tokens@^0.8`.

  Nothing changes on screen for an app already on pharos-tokens 0.8. The z-index and colour vars that pharos-react read with a fallback value (`--pharos-z-index-modal`, `-popover`, `-toast`, `--pharos-color-surface-card`, `--pharos-color-border-subtle`) now come from the tokens alone, since every supported version defines them. This range is what lets the next releases use the warm surfaces (`paper-*`, `rule-*`) and the rest of the tokens published since 0.5.

## 0.21.1

### Patch Changes

- f194e9c: A disabled Combobox now looks disabled. Its whole control (the single-select box and the multi-select chips box) drops to the 0.5 opacity Input and the Select trigger use, and the chevron, the clear button and a chip's remove button show the `not-allowed` cursor. Until now only the text field had `cursor: not-allowed`, so a disabled Combobox read as editable next to disabled fields that were greyed out.

## 0.21.0

### Minor Changes

- b12d3b9: New `Toast` (decision D30): `ToastProvider`, `Toaster` and `useToast()` over Base UI's Toast. Brief feedback in a corner — or centred on an edge — that closes on its own after seven seconds, pausing while the pointer or focus is on it. Variants `default | success | info | warning | destructive` as in `Badge`, each but `default` with an icon. The region is a live region from the start, F6 moves focus into it, and the consumer names it and its close buttons (`label`, `closeLabel`). A toast with an `action` stays until closed, and acting on it closes it. Logical `position` (`top-center`, `bottom-end`…) and an `offset` from that edge (pixels or any CSS length), on the toast layer of D29.

## 0.20.3

### Patch Changes

- aeb6a34: Dialog and Sheet move to the modal layer of the z-index scale (decision D29). Their backdrop and panel now use `--pharos-z-index-modal` (fallback 1400) instead of `--pharos-z-index-popover`, so a modal opened over another one covers it, backdrop included. The positioners of Select, Combobox, Popover and DropdownMenu keep `--pharos-z-index-popover`, with its fallback raised from 1000 to 1500, so a list opened from inside a Dialog or Sheet still paints above it. An app on pharos-tokens 0.6 or later gets these values from the tokens; an older one gets them from the fallbacks.

## 0.20.2

### Patch Changes

- 3a5656c: `Select` and `Combobox`: a long option now wraps onto as many lines as it needs instead of being cut with an ellipsis, so the end that tells similar options apart (a timezone's name, for instance) stays readable. The check mark of the selected option sits on its first line.

## 0.20.1

### Patch Changes

- 51776a5: Input, Textarea and Combobox type at 16px on touch screens (`pointer: coarse`), so iOS Safari no longer zooms the page into a focused field and consumers can stop forbidding zoom with `maximum-scale=1` (WCAG 1.4.4). Desktop sizes are unchanged.

## 0.20.0

### Minor Changes

- edb7de3: Per-component RSC granularity (#80). The library now ships one file per atom
  (`dist/components/Button.js`, …) via a `preserveModules` build, and each atom
  that uses React hooks / context / a Base UI primitive carries its own per-file
  `"use client"` directive (Avatar, Button, IconButton, Checkbox, Combobox,
  Dialog, DropdownMenu, Popover, RadioGroup, Select, Sheet, Switch). Stateless
  atoms (`Badge`, `Card`, `Input`, `Separator`, `Textarea`, `Spinner`) ship
  **without** the directive, so they are now importable from React Server
  Components. Replaces the old blanket `"use client"` bundle banner.

  Additive, non-breaking:

  - The named barrel API is unchanged — `import { Card } from '@code-sherpas/pharos-react'` and the single `@code-sherpas/pharos-react/styles.css` import work exactly as before.
  - New deep-import subpaths per component (`import { Card } from '@code-sherpas/pharos-react/Card'`) allow finer tree-shaking.
  - `class-variance-authority` and `clsx` are now bundler-external (they are already runtime `dependencies`, installed transitively), so the multi-entry output ships bare specifiers instead of an inlined copy.

  Consumers that only use stateless atoms no longer pull the whole library
  client-side, and bundles shrink to the atoms actually imported.

## 0.19.0

### Minor Changes

- 9781926: Add `RadioGroup` + `RadioGroupItem`, a set of mutually exclusive options (the
  shadcn RadioGroup contract) over Base UI's `RadioGroup` + `Radio` —
  `role="radiogroup"` / `role="radio"`, arrow-key navigation, single selection,
  and the shared Button / Input / Checkbox / Switch focus ring. Completes the
  boolean/choice form-control family (Checkbox → Switch → Radio). Compound
  (group + item) because the selection semantics live on the group. Label-less by
  design (D11): pair the group with a `<label>` / `aria-labelledby` and each item
  with a `<label htmlFor>`; error via `aria-invalid` on the group. The selected
  dot is a CSS `<span>` — no icon dependency.

## 0.18.0

### Minor Changes

- 414d5a0: Add `Switch`, a single on/off toggle (the shadcn Switch contract) over Base
  UI's `Switch` — `role="switch"`, Space to toggle, and the shared Button / Input
  / Checkbox focus ring. Sibling to `Checkbox` in the boolean form-control
  family: same `checked` / `onCheckedChange` / `disabled` API, no third
  `indeterminate` state (a toggle is binary). Label-less by design (D11): pair
  with a `<label htmlFor>`; error via `aria-invalid`. Geometry is fully
  token-derived (40×24 track, 16px thumb, spacing-4 travel); no icon dependency.

## 0.17.0

### Minor Changes

- c443585: Add `Checkbox` — a single square selection control (the shadcn Checkbox contract over Base UI's `Checkbox`: `role="checkbox"` with `aria-checked="mixed"` for the indeterminate state, a hidden form input, Space to toggle, and the shared Button/Input focus ring).

  First of the form-control family (Checkbox → Switch → Radio). Label-less by design (Escuela 1) — pair with a `<label htmlFor>`; error via `aria-invalid`. Indeterminate is a boolean `indeterminate` prop (Base UI's shape, not shadcn's `checked="indeterminate"` union). Check/dash marks are inline SVG — no icon dependency added to the bundle.

## 0.16.0

### Minor Changes

- 330128c: Add `Dialog` — a centered modal panel (the shadcn Dialog contract over Base UI's `Dialog`: focus trap, scroll lock, backdrop, Escape / backdrop-click dismiss, focus return to the trigger).

  Compound parts: `Dialog`, `DialogTrigger`, `DialogContent`, `DialogHeader`, `DialogTitle`, `DialogDescription`, `DialogFooter`, `DialogClose`. Sibling of `Sheet` (same Base UI primitive) — Dialog is the centered modal, Sheet the edge-docked panel. `DialogContent` collapses Base UI's `Portal` + `Backdrop` + `Popup` and shares the `--pharos-z-index-popover` overlay layer so a `Select` / `Popover` opened from inside the dialog still stacks above it.

## 0.15.0

### Minor Changes

- ae08347: Add `Sheet` — a modal panel that docks to a viewport edge and slides in (the shadcn Sheet contract over Base UI's `Dialog`: focus trap, scroll lock, backdrop, Escape / backdrop-click dismiss, focus return to the trigger).

  Compound parts: `Sheet`, `SheetTrigger`, `SheetContent` (with a `side` axis: `top | right | bottom | left`, default `right`), `SheetHeader`, `SheetTitle`, `SheetDescription`, `SheetFooter`, `SheetClose`, plus the `sheetVariants` helper. `SheetContent` collapses Base UI's `Portal` + `Backdrop` + `Popup` and shares the `--pharos-z-index-popover` overlay layer so a `Select` / `Popover` opened from inside the sheet still stacks above it. Distinct from `Popover` (non-modal, anchored) and `DropdownMenu` (menu-button).

## 0.14.3

### Patch Changes

- d67e70c: fix(Combobox): anchor the multi-select popup to the chips control box, not the input

  In a `Combobox multiple`, Base UI resolves the popup anchor as
  `inputGroupElement ?? inputElement`. Single-select wraps Base UI's `InputGroup`
  (`ComboboxControl`), so the popup anchored to the full-width control. But
  multi-select uses `Combobox.Chips` (`ComboboxChips`) as the bordered box, and
  `Chips` registers no `inputGroupElement` — so the anchor fell back to the
  `Input`, which floats at the end of the chip row. Once several chips pushed the
  input toward the right edge, the popup opened **narrow and shifted right**
  (anchored at the typing caret) instead of keeping the control width.

  `ComboboxChips` now publishes its DOM node through an internal context that
  `ComboboxContent` reads and passes as the `Positioner`'s `anchor`, so the popup
  keeps a **constant width = the control** (`width: var(--anchor-width)`),
  left-aligned, regardless of where the input sits. Single-select is unchanged:
  no chips box means no anchor override, so Base UI keeps anchoring to the
  `ComboboxControl` as before.

  No public TypeScript API change. Surfaced in Alexandria's `AddUsers` /
  `AddSkills` multi-select pickers.

## 0.14.2

### Patch Changes

- d70eb1a: fix(overlays): give the anchored popups a configurable z-index so they clear host-app overlays

  `Combobox`, `Select`, `DropdownMenu` and `Popover` portal their popup to the end
  of `<body>`, which floats it above in-flow content — but **not** above a
  host-app overlay that carries its own `z-index` (a drawer, a modal). Worse, a
  `z-index` set on the popup surface (`*Content`) is inert: Base UI's `Positioner`
  anchors with `transform`, which creates a stacking context that traps any
  `z-index` on its descendants. So a consumer could not lift the popup from the
  outside at all.

  The `z-index` now lives on the **Positioner** (where it is not trapped), sourced
  from `var(--pharos-z-index-popover, 1000)`. Apps with no high z-index scale get
  a sensible default; an app whose own overlays sit higher (e.g. a drawer at
  `z-index: 10000`) raises **every** Pharos popup at once by overriding
  `--pharos-z-index-popover` in `:root` — no per-call-site className. This closes
  the long-standing "shared `--pharos-z-index-*` scale" follow-up the four
  overlay modules carried.

  No public TypeScript API change. Surfaced while adopting the `Combobox`-multiple
  pickers in Alexandria, whose `AddSkills` picker lives inside a `z-index: 9999`
  drawer and had its listbox rendering behind the drawer.

## 0.14.1

### Patch Changes

- a9605d8: fix(Select): anchor the listbox below the trigger instead of overlapping it

  `SelectContent` now forces Base UI's `alignItemWithTrigger` to `false`. Base UI's
  `Select.Positioner` defaults it to `true` — the native-`<select>` / macOS
  behaviour that floats the popup _over_ the trigger and, as a side effect,
  silently ignores the `side` / `align` / `sideOffset` props (it forces
  `renderedSide = 'none'`). The listbox therefore covered the trigger box, and the
  documented "opens below the trigger, 8px away" defaults never applied.

  With `alignItemWithTrigger={false}` the listbox opens **below the trigger** with
  the 8px `sideOffset`, matching the dominant web convention (shadcn
  `position="popper"`, Ant, Mantine) and — decisively — making `Select` consistent
  with `Combobox`, whose Base UI primitive has no item-alignment mode and always
  anchors adjacent. No public API change. D17 refinement; see NAMING-decisions § Select + Combobox.

  Also fixes a pre-existing critical a11y issue surfaced by the same change:
  `SelectSeparator` re-exported Base UI's generic `Separator` (`role="separator"`),
  which is not a permitted child of the `listbox` role and failed axe's
  `aria-required-children` on a grouped Select. It now renders decoratively
  (`aria-hidden`, `role="none"`) — the grouping semantics already live on
  `SelectGroup` / `SelectLabel`, matching Radix / shadcn.

## 0.14.0

### Minor Changes

- 6345498: Add the `Select` and `Combobox` atoms — the selection family (Decision D17).

  Two atoms split by interaction contract, matching the shadcn / Base UI / ARIA
  APG consensus:
  - **`Select`** — pick from a known set of options (the ARIA listbox pattern,
    no text input). Wraps Base UI's `Select.*`. Parts: `Select`, `SelectTrigger`,
    `SelectValue`, `SelectContent`, `SelectItem`, `SelectGroup`, `SelectLabel`,
    `SelectSeparator`.
  - **`Combobox`** — a text input that filters a known set (the APG combobox
    pattern). Wraps Base UI's `Combobox.*`. Parts: `Combobox`, `ComboboxControl`,
    `ComboboxChips`, `ComboboxInput`, `ComboboxTrigger`, `ComboboxClear`,
    `ComboboxChip`, `ComboboxChipRemove`, `ComboboxContent`, `ComboboxList`,
    `ComboboxItem`, `ComboboxEmpty`, `ComboboxGroup`, `ComboboxGroupLabel`,
    `ComboboxSeparator`.

  Multi-select is the `multiple` axis on each root (not a separate atom);
  single-select closes on pick, multi-select keeps the popup open. Both popups
  take `min-width: var(--anchor-width)` so they are never narrower than their
  control. The trigger/control share the Input chrome (WCAG 1.4.11 border tone,
  brand focus ring, `sm`/`md`/`lg` size grid). Following Escuela 1 (D11) neither
  atom owns label/helper/error — compose those and convey error via
  `aria-invalid`.

## 0.13.0

### Minor Changes

- 0cb3869: Add the `Popover` compound atom (Decision D16).

  Free-form content anchored to a trigger, wrapping Base UI's `Popover.*`
  parts, which implement the ARIA **dialog** pattern as a **non-modal**
  disclosure: `role="dialog"` on the popup, focus moves into it on open and
  returns to the trigger on close, Escape and outside-click dismiss it, and
  focus is NOT trapped (the rest of the page stays interactive).

  Naming follows shadcn rather than Base UI's `Popover` parts. The surface
  collapses Base UI's `Portal` + `Positioner` + `Popup` into a single
  `PopoverContent` exposing `side` / `align` / `sideOffset` / `alignOffset`
  (`align` defaults to `center`, unlike DropdownMenu's `start`). Parts shipped
  in v1: `Popover`, `PopoverTrigger`, `PopoverContent`, `PopoverTitle`,
  `PopoverDescription`, `PopoverClose`.

  Deliberately distinct from the `DropdownMenu` atom (D15): a DropdownMenu is
  for commands (menu-button contract — `role="menu"`/`menuitem`, roving
  focus); a Popover holds arbitrary content (forms, navigation, panels) under
  the disclosure/dialog contract. The two wrap different Base UI primitives
  (`Menu` vs `Popover`) and share no machinery — 7 of 8 surveyed top-tier
  design systems separate them. `PopoverArrow`, a non-trigger `PopoverAnchor`
  (the future Combobox will want it) and a modal `Backdrop` are deferred — no
  consumer exercises them yet and the compound API makes them additive without
  a breaking change.

## 0.12.0

### Minor Changes

- 270aec0: Add the `DropdownMenu` compound atom (Decision D15).

  An action menu anchored to a trigger, wrapping Base UI's `Menu.*` parts,
  which implement the ARIA APG **menu-button** pattern (`role="menu"` /
  `menuitem`, roving focus, arrow-key navigation, typeahead, and
  Escape-to-close with focus return to the trigger).

  Naming follows shadcn rather than Base UI's `Menu`. The surface collapses
  Base UI's `Portal` + `Positioner` + `Popup` into a single
  `DropdownMenuContent` exposing `side` / `align` / `sideOffset`. Parts
  shipped in v1: `DropdownMenu`, `DropdownMenuTrigger`,
  `DropdownMenuContent`, `DropdownMenuItem` (with a `destructive` variant),
  `DropdownMenuSeparator`, `DropdownMenuLabel`, `DropdownMenuGroup`.

  Deliberately distinct from a future `Popover` atom: a DropdownMenu is for
  commands (menu-button contract); free-form anchored content belongs in a
  Popover (disclosure/dialog contract). 7 of 8 surveyed top-tier design
  systems separate the two. `CheckboxItem`, `RadioItem`, submenus and
  `LinkItem` are deferred — no consumer exercises them yet and the compound
  API makes them additive without a breaking change.

## 0.11.1

### Patch Changes

- f052ca8: Mark the published ESM bundle as client-only via a `"use client"` banner.

  Avatar (D14) calls `createContext(...)` three times at module top level
  (shape / loading / group). Without the banner, Next.js evaluates the
  Pharos module during its RSC build-time analysis pass and fails with
  `TypeError: (0 , c.createContext) is not a function` while collecting
  page data for any route whose layout transitively imports an Avatar.

  The banner is the same convention every React DS ships with
  (MUI / Chakra / Radix / shadcn). The atoms that have no hooks
  (Card / Separator) lose server-render-ability as a side effect; this is
  acceptable since they were never advertised as server-safe and React DS
  libraries are universally client-only today.

  The Avatar source file also carries its own `"use client"` directive so
  the intent is visible to anyone reading the source.

## 0.11.0

### Minor Changes

- 584821e: Add the `Avatar` compound atom (Decision D14). Ships `Avatar`,
  `AvatarImage`, `AvatarFallback`, and `AvatarGroup` as named exports.
  - Three named sizes (`sm` / `md` / `lg` = 32 / 40 / 48 px) align with
    the IconButton height grid; a numeric `size={number}` writes
    `width` / `height` inline for one-off cases (profile pictures,
    compact stacks).
  - Two shapes (`circle` default, `square` via the `radius-md` token).
  - Compound API (`AvatarImage` + `AvatarFallback`) follows the
    shadcn / Radix / Base UI / Chakra contract — the fallback content is
    composed explicitly by the consumer (Escuela 1, D11). No magic
    `name` prop, no built-in initials computation.
  - `AvatarGroup` stacks Avatar children with proportional negative
    margin and a `box-shadow` ring that defaults to the page surface
    (`--pharos-avatar-group-ring`). The `max` prop caps visible avatars
    and collapses the surplus into a final `+N` Avatar with accessible
    name `{N} more`.
  - `render` prop on the root composes the Avatar as a different element
    while keeping its styles (e.g. `render={<a href="/profile" />}`).
  - No status-badge primitive in v1 — deferred to composition with a
    future Badge positioning helper.

## 0.10.0

### Minor Changes

- a3f5ef3: Add `IconButton` atom — icon-only pressable control. Dedicated atom rather than a `<Button size="icon">` variant (Decision D13, 2026-04-30): six of eight top-tier DSes ship a dedicated `IconButton` (Material 3, MUI, Chakra, Radix Themes, IBM Carbon, plus Mantine's `ActionIcon`), and a dedicated atom enforces `aria-label` (or `aria-labelledby`) at the **type level** instead of leaving WCAG 4.1.2 compliance as a runtime warning the way Chakra / Mantine do.

  Public API mirrors Button: `intent="primary | secondary | ghost | destructive"` × `size="sm | md | lg"` × native `<button>` props × Base UI `render` prop for composition (`<IconButton render={<Link to="/next" />} aria-label="Next">`). Defaults: `intent="ghost"` (the dominant icon-only case is low-emphasis — close, dismiss, toolbar action), `size="md"`. Square dimensions matching the Button height grid (32 / 40 / 48 px); `border-radius: var(--pharos-radius-full)` produces a perfect circle. Direct-child `> svg` selector sizes Lucide icons (which ship with hardcoded `width="24" height="24"`) to 16 / 20 / 24 px to match the icon slot.

  `isLoading` prop wired into the atom because the icon-only case is materially worse without it: with a Button the consumer can compose `<Button disabled><Spinner /><span>Saving</span></Button>`, but with an IconButton the slot has to be **swapped** (icon while idle, Spinner while loading), forcing two render branches at every async call-site. Setting `isLoading` swaps the slot for `<Spinner size={size}/>`, sets `disabled`, and exposes `aria-busy="true"`.

  No integrated Tooltip (diverges from IBM Carbon's mandatory tooltip): `aria-label` already satisfies WCAG 4.1.2; tooltip is a separate composition concern and a separate atom (not yet shipped). No `selected` toggle state in v1: no Alexandria call-site exercises the toggle pattern today; additive when needed.

  Adoption contract documented in `NAMING-decisions.md` — the release pairs with an Alexandria PR that replaces `CloseButton`, `CloseButtonCircle`, `NextCircleButton`, `PreviousCircleButton` with the corresponding `<IconButton>` mappings, and folds the icon-only call-sites of `AsyncLoadingButton` / `PublishButton` / `UnpublishButton` / `AddButton` into the atom's built-in `isLoading`.

## 0.9.0

### Minor Changes

- 92d84b0: Add `Spinner` atom — visual loading indicator with `role="status"` for assistive tech, three sizes (`sm` / `md` / `lg`) aligned with the form-control grid (16 / 20 / 24 px), and `currentColor` inheritance so it picks up the parent's text colour automatically (composition cases like `<Button intent="primary"><Spinner /></Button>` work out of the box, no `Button isLoading` prop required at the atom level).

  Inline SVG with CSS `@keyframes` rotation — zero icon-library dependencies (no `lucide-react`, no `framer-motion`). Honours `prefers-reduced-motion` by slowing the rotation to 4 s instead of removing it (assistive UX still benefits from the in-progress cue).

  `srLabel` prop (default `"Loading…"`) is rendered as visually-hidden text inside the status node; pass an action-specific label (`"Saving template…"`, `"Deleting…"`) when relevant. No `tone` axis on the atom; consumers set the colour by setting `color` on the parent or via `className` — same pattern Radix Themes / shadcn / Mantine use.

## 0.8.0

### Minor Changes

- 1eab57c: Add `Textarea` atom — multi-line text input that mirrors the form-control chrome of `Input` (border tone `neutral-500` for WCAG 1.4.11 compliance, identical focus ring, identical inline padding per size). No `variant` axis (composition Escuela 1, decision D11): error state via `aria-invalid="true"`, message text rendered by the consumer or by the future `<Field>` molecule.

  Three `size` values (`sm` / `md` / `lg`) align inline padding and font-size with `Input` so a textarea sits flush next to inputs in the same form. Vertical dimension uses `min-height` (~3-4 lines at the size's font-size) plus `resize: vertical` so users can drag the bottom edge to grow it; consumers can override via `style.resize` if needed.

## 0.7.0

### Minor Changes

- b1680e6: Add `Card` atom with the slot family `CardHeader`, `CardTitle`,
  `CardDescription`, `CardContent`, `CardFooter`.

  Public API:

  ```tsx
  <Card variant="default | elevated | outlined">
    <CardHeader>
      <CardTitle>Title</CardTitle>
      <CardDescription>Description</CardDescription>
    </CardHeader>
    <CardContent>{children}</CardContent>
    <CardFooter>{actions}</CardFooter>
  </Card>
  ```

  Three variants on the border-intensity hierarchy (Decision D12):
  - `default` — subtle border `--pharos-color-neutral-200`, no shadow.
    ~85 % of Alexandria's container surfaces map here.
  - `elevated` — soft shadow `--pharos-shadow-md`, no border. For
    surfaces that should lift off the canvas (modal inner surfaces,
    callouts).
  - `outlined` — emphasised border `--pharos-color-neutral-300`, no
    shadow. The middle tier — deliberately more visible than `default`
    but still non-interactive, so it never reaches the strong
    `neutral-500` reserved for `Input` / `Button intent="secondary"` /
    `Badge variant="outline"` (D10).

  Sub-components are exported as individual primitives, the same
  pattern shadcn uses. Every slot is optional; an empty Card or a
  content-only Card is equally valid. `CardTitle` renders as a `<div>`
  on purpose — atoms do not impose document-outline semantics; the
  consumer wraps in `<h2>` / `<h3>` or sets `role="heading"` +
  `aria-level` themselves.

  This release closes the second half of the post-Input visual
  disonance fix: `Separator` (this same release) and `Card`
  (`variant="default"`) share the subtle `neutral-200` tone, so once
  Alexandria adopts both, the running app expresses three readable
  boundary levels — subtle (separator + default card), emphasised
  (outlined card), strong (interactive controls). The Input that
  previously read as "out of place" reads as deliberately the focal
  interactive element.

  Cross-DS rationale and Alexandria mapping live in
  `NAMING-decisions.md` under "Card".

- a6a1319: Add `Separator` atom — visual or semantic divider between two regions.

  Public API:

  ```tsx
  <Separator orientation="horizontal | vertical" decorative={true | false} />
  ```

  Defaults: `orientation="horizontal"`, `decorative={true}`. Native
  `<div>` props pass through unchanged.

  The atom is the first realisation of **Decision D12** (subtle borders
  for non-interactive surfaces). Resting tone is
  `--pharos-color-neutral-200`, the same intensity Carbon `border-subtle`,
  Adobe Spectrum gray-200 and Polaris use for dividers. WCAG 1.4.11 does
  not apply (a separator is not a UI component or a state indicator), so
  the strong `neutral-500` reserved for interactive controls (Input,
  Button secondary, Badge outline — D10) deliberately stays out of this
  primitive.

  When `decorative={true}` (default) the element is `role="none"` and
  ignored by assistive tech. When `decorative={false}` it becomes
  `role="separator"` and, for vertical separators, exposes
  `aria-orientation="vertical"` (per the ARIA APG spec, the attribute is
  omitted on horizontal separators because that is the role's default).

  The cross-DS rationale, the contrast math and the three-level border
  hierarchy that lands with this release live in `NAMING-decisions.md`
  under "Cross-cutting: border intensity hierarchy".

  Adoption note: the upcoming Alexandria PR audits the ~80 ad-hoc divider
  call-sites (`<hr>` + `border-t`/`border-b` + `<div className="h-px ..." />`)
  and swaps the standalone divider patterns to `<Separator>`. Tailwind
  borders that are actually a side of a Card surface stay on the
  container until `Card` ships next.

## 0.6.0

### Minor Changes

- 5e62499: Add `Input` atom — the first form-control primitive in Pharos.

  Single chrome (no `variant` axis) with three sizes (`sm | md | lg`) whose
  heights match the Button grid. Native HTML `<input>` props pass through
  unchanged. Error state is conveyed through the standard
  `aria-invalid="true"` attribute, not a custom `error` prop — the CSS
  reacts to the attribute, matching shadcn / Base UI / Mantine. Helper /
  message text and the surrounding label are the consumer's responsibility
  (Escuela 1 composition); a `<Field>` molecule that encapsulates the full
  label + control + message contract is planned for a later release.

  Public API:

  ```tsx
  <Input size="sm | md | lg" />
  <Input aria-invalid="true" />
  <Input disabled />
  <Input readOnly />
  ```

  The Alexandria → Pharos mapping is documented in `NAMING-decisions.md`.
  At adoption time, Alexandria's local `Input.tsx` becomes a thin
  Field-style wrapper that renders `<PharosInput aria-invalid={...} />`
  plus the existing `<FormFieldMessage>` — the same incremental pattern
  used for `Pill → Badge`, so the 11 call-sites under
  `@/web-application-src/common/components/form/Input` keep their current
  prop surface.

  This release also normalises the resting border of every outlined
  primitive to `--pharos-color-neutral-500`, which clears WCAG 1.4.11
  (Non-text Contrast, 3:1 against the surface). Three components carry
  the deliberate visual shift:
  - `Input` — lands at `neutral-500` from day one.
  - `Button intent="secondary"` — was `neutral-200`, now `neutral-500`;
    hover no longer shifts the border tone (background change is
    enough to express the state).
  - `Badge variant="outline"` — was `neutral-300`, now `neutral-500`.

  The cross-DS rationale, the contrast math, and the visual trade-off
  live in `NAMING-decisions.md` under "Cross-cutting: control border
  intensity (WCAG 1.4.11)".

## 0.5.1

### Patch Changes

- 3f34353: `Badge` shape changes from `rounded-md` to `rounded-full` for visual
  coherence with `Button`. No API change; `<Badge variant="...">` keeps
  the same props and the same seven variants. Consumers see only the
  corner radius change in `dist/styles.css`.

  Rationale: the Pharos Button is fully rounded across every size
  (documented in `NAMING-decisions.md`, aligned with Alexandria's
  dominant 117 `rounded-full` button usages). A `rounded-md` Badge
  sitting next to a `rounded-full` Button gives the system two corner
  languages — pill for actions, rectangle for labels — for no reader
  benefit. One shape across primitives keeps Pharos recognisable as
  one system. Industry is split (shadcn / Polaris / Bootstrap default
  to `rounded-md`; Mantine / MUI Chip / Tailwind UI status pills
  default to `rounded-full`); neither choice violates a documented
  best practice. Picking `rounded-full` resolves the internal
  inconsistency.

  `white-space: nowrap` and `width: fit-content` were already in place
  to keep long labels intact.

## 0.5.0

### Minor Changes

- 58e4d83: Add `Badge` component (second atom of Phase 2). State-of-the-art
  shadcn-style API: a single `variant` axis with seven values
  (`default`, `secondary`, `destructive`, `outline`, `success`,
  `warning`, `info`). One shape (rounded-md rectangle), no built-in
  `onRemove` — chip-removable UX is composed externally with a sibling
  button.

  Public exports:
  - `Badge` — the component.
  - `badgeVariants` — CVA helper for consumers that need to style a
    custom element with the same variant classes.
  - `BadgeProps` — type for the props.

  Tokens consumed: `--pharos-color-neutral-{100,300,900}`,
  `--pharos-color-base-white`,
  `--pharos-color-semantic-{success,warning,error,info}-{fg,on}`,
  `--pharos-radius-md`, `--pharos-spacing-{1,2,5}`,
  `--pharos-font-family-sans`, `--pharos-font-size-xs`,
  `--pharos-font-weight-medium`.

  Naming and migration mapping from Alexandria's `Pill` / `Chip` /
  `StatusBadge` is documented in `NAMING-decisions.md` per the
  state-of-the-art rule (PLAN §7, AGENTS.md): Alexandria adapts to
  Pharos at adoption time, not the reverse.

## 0.4.0

### Minor Changes

- 27f233f: Remove `PharosHello` (seed component used only to validate the publishing
  pipeline) and its named exports `PharosHello` and `PharosHelloProps`.
  The Phase 2 atom roadmap supersedes it: `Button` is the first real component
  and the rest of the atoms follow.

  Tagged `minor` rather than `major` because the package is still in 0.x
  (per npm convention, breaking changes in 0.x bump minor; reserving the 1.0
  jump for an explicit "API now stable" milestone).

  Migration: any consumer importing `PharosHello` removes the import. There
  are no behavioural replacements — the component never had a production use
  case.

## 0.3.0

### Minor Changes

- 296f8d3: Migrate the published bundle from Tailwind v4 + CVA-with-utility-strings to **CSS Modules** (Decision D9). The bundle now contains zero `@layer` rules, zero preflight, zero global resets, and no Tailwind classes — just hashed CSS Modules class names that the React components reference. Consumers can use `pharos-react` regardless of whether their app uses Tailwind v3, v4, or no CSS framework at all.

  **Why this is a real change for consumers, not just an internal refactor**

  Earlier releases (`0.1.0`–`0.2.2`) shipped Tailwind v4 compiled output with `@layer base`, `@layer utilities`, and a global preflight in `dist/styles.css`. Tailwind v3's PostCSS plugin (used by Next.js + Tailwind v3 apps) reinterpreted that output as Tailwind source and failed with `@layer base is used but no matching @tailwind base directive`. Even consumers without Tailwind v3 received an unwanted CSS reset.

  The new bundle is a flat list of hashed-class rules and CSS variables sourced from `--pharos-*` tokens. No PostCSS plugin can misinterpret it. It works the same in every React stack.

  **Public API surface**
  - Components and props are unchanged. `Button` accepts the same `intent` / `size` axes, the same `render` prop, the same children.
  - Each component now sets `data-pharos-intent` and `data-pharos-size` attributes on its rendered element. Tests, e2e suites, and consumer CSS can use these as stable hooks (the underlying class names are hashed and not part of the API).
  - `cn` is now a `clsx` shim — `tailwind-merge` is no longer a dependency. Consumers that need Tailwind class-conflict resolution should use their own `tailwind-merge` helper. Pharos's class names are CSS Modules hashes that no resolver would touch anyway.
  - `tailwindcss`, `@tailwindcss/vite`, `tailwind-merge` removed from this package's dependency tree.

  **Consumer migration**

  For most consumers, no code change is required — the package's exports are byte-compatible at the `.tsx` level. If you were relying on:
  - A specific Tailwind utility class on a Pharos component (e.g. asserting in a test that `<Button>` has `bg-neutral-900`), switch to the `data-pharos-intent="primary"` / `data-pharos-size="md"` attributes.
  - The Tailwind preflight that used to ship inside `pharos-react/styles.css`, you must now provide your own (typical apps already do).
  - The exported `cn` helper for `tailwind-merge` semantics, install `tailwind-merge` directly.

## 0.2.2

### Patch Changes

- 719ac6e: Fix `dist/index.d.ts` shipping as an empty `export {}` — every previously published release (0.1.0, 0.2.0, 0.2.1) failed to expose `Button`, `ButtonProps`, `PharosHello`, `cn` to TypeScript consumers. Root cause: `vite-plugin-dts` with `rollupTypes: true` uses API Extractor, which silently fails when TypeScript is newer than its bundled compiler engine and produces an empty barrel. Disabled `rollupTypes` and added a dedicated `tsconfig.build.json` (`rootDir: src`) so per-file declarations are emitted directly under `dist/` and the public exports resolve correctly. No runtime change.

  Also wires a `verify:dist-types` smoke check directly into `pnpm build`: a tiny consumer file under `tests/dist-types-smoke.ts` imports every public symbol from the built `dist/` and is type-checked with a dedicated `tsconfig.dist-smoke.json`. Any future regression that ships an empty / incomplete barrel — for any reason — fails the build step (and therefore CI, `prepublishOnly`, and local builds) before a release can be cut.

## 0.2.1

### Patch Changes

- 893e2eb: Bump `@code-sherpas/pharos-tokens` peer range from `^0.3.0` to `^0.4.0`. Picks up Decision D8 (default sans-serif is now Outfit-first + Inter fallback) and the relaxed `engines.node>=22` of the tokens package. No source change in this package.

## 0.2.0

### Minor Changes

- b8adc16: add Button component, adopt Base UI render prop, complete token theme mapping

  First Pharos component, following shadcn/ui canonical naming:
  - Variants via CVA: `intent` (`primary` / `secondary` / `ghost` /
    `destructive`) and `size` (`sm` / `md` / `lg`).
  - Native `<button>` with `type="button"` default, full keyboard
    activation, and `focus-visible` rings tied to Pharos tokens.
  - Composition via Base UI's `render` prop (element or function) so
    consumers can render the Button as a router `<Link>`, an anchor, or
    any wrapper without losing styling or behavior. Powered by
    `useRender` from `@base-ui/react` (added as peer dependency).

  Alongside the component, the `@theme inline` block in
  `src/styles/index.css` now maps **every** Pharos token category onto
  Tailwind v4's theme namespaces — colors, radius, spacing, typography
  (families, sizes, weights, line heights, letter spacing), shadows,
  motion (duration + easing) and z-index. Every utility class that
  pharos-react or its consumers rely on (`p-4`, `text-sm`, `shadow-md`,
  `ease-out`, `z-modal`, ...) resolves to a `--pharos-*` CSS var, which
  means a runtime override at the `--pharos-*` layer propagates to the
  whole UI.

  See `NAMING-decisions.md` for the Alexandria → Pharos mapping.

## 0.1.0

### Minor Changes

- d03c498: Initial release — scaffolded React component library consuming
  `@code-sherpas/pharos-tokens` via `@theme inline`.

  Ships a single demo component (`PharosHello`), the `cn` helper on top of
  `clsx` + `tailwind-merge`, and the compiled stylesheet at
  `@code-sherpas/pharos-react/styles.css`. Intended as a baseline so
  downstream consumers (`alexandria-design`, `alexandria-web-application`)
  can start integrating the import path and peer-dependency chain before
  real components land in Phase 2.
