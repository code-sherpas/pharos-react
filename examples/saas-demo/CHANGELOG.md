# @examples/saas-demo

## 0.0.49

### Patch Changes

- Updated dependencies [771fa73]
- Updated dependencies [afa65b5]
  - @code-sherpas/pharos-react@7.3.0

## 0.0.48

### Patch Changes

- Updated dependencies [b5f60a8]
- Updated dependencies [8abc9e8]
- Updated dependencies [04df567]
- Updated dependencies [8a0cec6]
  - @code-sherpas/pharos-react@7.2.0

## 0.0.47

### Patch Changes

- Updated dependencies [bd94bec]
  - @code-sherpas/pharos-react@7.1.0

## 0.0.46

### Patch Changes

- Updated dependencies [7f1de01]
  - @code-sherpas/pharos-react@7.0.1

## 0.0.45

### Patch Changes

- Updated dependencies [4dab699]
- Updated dependencies [306cdb5]
- Updated dependencies [1051c48]
- Updated dependencies [b9b7be5]
- Updated dependencies [a4b4345]
  - @code-sherpas/pharos-react@7.0.0

## 0.0.44

### Patch Changes

- 8633c15: **Deliberate visual change** in `Dialog`, `AlertDialog`, `Sheet` and `SidePanel` (both forms): while their body scrolls, the line that set the pinned header and footer apart on both edges is gone. In its place, the same edge shadow as `ScrollArea`'s marks each side past which content remains, and only that side: under the header while some content lies above, over the footer while some lies below; on the panel's own edge where nothing is pinned there (no header or footer, or a panel too low to pin them). It fades in by its opacity, nothing moves, it lets clicks through and it is not announced. The `Dialog` at full screen (below `breakpoint.compact`) follows the same rule: it no longer draws the line whether or not it scrolls, so a full-screen dialog that does not scroll shows nothing between its header, body and footer.

  - `data-pharos-scrollable` keeps its meaning. The panel (SidePanel inline: its body, `data-pharos-slot="side-panel-body"`) now also carries `data-pharos-overflow-top` and `data-pharos-overflow-bottom`, the same attributes and the same measure as `ScrollArea`, measured again whenever it scrolls.
  - The shadows are two `aria-hidden` elements, `data-pharos-slot="scroll-edge-shadow"` with `data-pharos-edge="top|bottom"`, rendered first and last inside the element that scrolls. They take no room in the layout and never carry `hidden`, so a consumer's reset that hides `[hidden]` (Tailwind's preflight, Bootstrap's reboot) cannot hide them; a consumer's own `:first-child` / `:last-child` selectors on the panel's children no longer match the header or the footer.
  - A control that takes the focus is kept clear of the shadow too (WCAG 2.4.11): the room between it and a pinned header or footer — or the panel's own edge, in a layer without them or while nothing is pinned — grows from `spacing.1` to `spacing.4`: the shadow reaches 10px past the edge and the focus ring 4px around the control, so the ring ends clear of the shadow. A control that fits between them, but not with that room on both sides, is kept wholly between them with the room there is shared above and below.

- 5dcf35f: Requires `@code-sherpas/pharos-tokens` `^1.4.1` (was `^1.3.0`): `ScrollArea` reads the scroll-edge shadows that pharos-tokens publishes since 1.4.0 (`shadow.scroll-edge-top` and `shadow.scroll-edge-bottom`, decision D44), with the visible value 1.4.1 gives them (`0 ±6px 8px -4px rgb(0 0 0 / 0.16)`). This peer bump is the only breaking change: no component, prop or variant changes. Install pharos-tokens 1.4.1 alongside this release: `pnpm add @code-sherpas/pharos-react@^6 @code-sherpas/pharos-tokens@^1.4.1`.

  Add `ScrollArea`: a zone of limited height whose content scrolls inside it, which shows without the person having to try that there is more content, and on which side. Deep import `@code-sherpas/pharos-react/ScrollArea`.

  - The system's scrollbar is never hidden nor replaced: it shows whenever the person's system shows it.
  - A shadow marks each edge past which content remains, only while some does; it fades in by its opacity, nothing moves, and it lets clicks through.
  - While its content overflows (taller, or only wider, than the zone), the zone is a `role="region"` named by the consumer — `aria-label` or `aria-labelledby`, required by the type — that Tab reaches (`tabindex="0"`) with a visible focus ring, and that the arrows, Page Up, Page Down, Home and End scroll. While its content fits it is a plain `div`; if it stops overflowing while it holds the focus, it stays reachable until the focus leaves.
  - A control focused near an edge is scrolled clear of the shadow, its focus ring included (`scroll-padding` of `spacing.4`: the shadow reaches 10px into the zone, the ring 4px around the control; WCAG 2.4.11).
  - `data-pharos-scrollable`, `data-pharos-overflow-top` and `data-pharos-overflow-bottom` on the scrolling element (`data-pharos-slot="scroll-area-viewport"`) say where content remains; measured again when it scrolls or when it or its content change size.
  - When content arrives — entries added, or one that grows — the zone is measured again even though it keeps its size, and it never moves the person: at the end, the bottom shadow appears; further up, it stays; and a zone that starts to overflow becomes the reachable, named region. Following the end as content arrives is the application's, through `ref`.
  - Its height is the consumer's: `className` and `style` go to the root. Every other prop goes to the scrolling element — `ref` (to scroll it from code), `id`, `onScroll`, `aria-describedby`, `data-*`.

- Updated dependencies [8633c15]
- Updated dependencies [5dcf35f]
  - @code-sherpas/pharos-react@6.0.0

## 0.0.43

### Patch Changes

- Updated dependencies [ab842c7]
  - @code-sherpas/pharos-react@5.3.6

## 0.0.42

### Patch Changes

- Updated dependencies [bac893f]
  - @code-sherpas/pharos-react@5.3.5

## 0.0.41

### Patch Changes

- Updated dependencies [ae655c5]
  - @code-sherpas/pharos-react@5.3.4

## 0.0.40

### Patch Changes

- Updated dependencies [e44ba0b]
  - @code-sherpas/pharos-react@5.3.3

## 0.0.39

### Patch Changes

- Updated dependencies [4d59c53]
  - @code-sherpas/pharos-react@5.3.2

## 0.0.38

### Patch Changes

- Updated dependencies [b9e359e]
- Updated dependencies [704f086]
  - @code-sherpas/pharos-react@5.3.1

## 0.0.37

### Patch Changes

- Updated dependencies [a64c0d6]
  - @code-sherpas/pharos-react@5.3.0

## 0.0.36

### Patch Changes

- Updated dependencies [9eab3a9]
  - @code-sherpas/pharos-react@5.2.1

## 0.0.35

### Patch Changes

- Updated dependencies [169fbbc]
  - @code-sherpas/pharos-react@5.2.0

## 0.0.34

### Patch Changes

- Updated dependencies [9548aec]
  - @code-sherpas/pharos-react@5.1.0

## 0.0.33

### Patch Changes

- Updated dependencies [5f928ef]
- Updated dependencies [5f928ef]
  - @code-sherpas/pharos-react@5.0.0

## 0.0.32

### Patch Changes

- 7362eb3: Requires `@code-sherpas/pharos-tokens` `^1.2.0` (was `^1.1.0`): `Dialog` reads the compact breakpoint that pharos-tokens 1.2.0 publishes (`breakpoint.compact`, 40rem; decision D32). This peer bump is the only breaking change: no component, prop or variant changes. Install pharos-tokens 1.2.0 alongside this release: `pnpm add @code-sherpas/pharos-react@^4 @code-sherpas/pharos-tokens@^1.2`.

  `Dialog` fills the screen below the compact width (a phone): no margin, no radius and no shadow, `DialogHeader` pinned at the top and `DialogFooter` at the bottom, and only what lies between them scrolls. A field the keyboard reaches under the pinned header or footer is scrolled clear of them (WCAG 2.4.11). From the breakpoint up it is the centered panel it was in 3.2.1, unchanged. The component reads the breakpoint with `matchMedia` and mirrors the form on `data-pharos-mode` (`centered` or `fullscreen`) on `DialogContent`; crossing the breakpoint with the dialog open, by turning the phone or resizing the window, only restyles the same panel, so what was typed and the focus stay. The modal contract is the same in both forms: focus moves in on open, Escape closes, and focus returns to what opened it. On the server it renders the centered form, and the browser corrects it after hydration. `AlertDialog` is not affected: a confirmation stays centered at every width.

- Updated dependencies [7362eb3]
  - @code-sherpas/pharos-react@4.0.0

## 0.0.31

### Patch Changes

- Updated dependencies [72fe3af]
  - @code-sherpas/pharos-react@3.2.1

## 0.0.30

### Patch Changes

- Updated dependencies [671e3e0]
  - @code-sherpas/pharos-react@3.2.0

## 0.0.29

### Patch Changes

- 8073aab: Dialog, AlertDialog and Sheet: the footer's actions wrap onto further rows when they do not fit side by side (320px, 200% zoom, labels that say what they do), still at the end and in DOM order, instead of running off the edge (WCAG 1.4.10). Button: a label wider than its whole container wraps between words inside a Button that is never wider than the container; heights become minimums (one line keeps 32 / 40 / 48). In a row a Button still does not shrink. No API change.
- Updated dependencies [8073aab]
  - @code-sherpas/pharos-react@3.1.1

## 0.0.28

### Patch Changes

- da52021: Add `TreeView` (ARIA APG Tree View): show a hierarchy, open and close its branches, walk it with the keyboard and a screen reader, and choose an item. Parts: `TreeView`, `TreeViewItem`, `TreeViewItemLabel`, `TreeViewItemDescription`, `TreeViewGroup`; deep import `@code-sherpas/pharos-react/TreeView`.

  - Open branches (`expanded` / `defaultExpanded` / `onExpandedChange`) and the chosen item (`value` / `defaultValue` / `onValueChange`, `aria-selected`), each controlled or not. Choosing does not follow focus; `onValueChange` is called on every choice, also of the item already chosen.
  - Keyboard: ↓ ↑, → ← (mirrored right to left), Home, End, Enter and Space choose, `*` opens the sibling branches, typeahead ignoring case and accents. One tab stop: the chosen item, else the one focused last, else the first.
  - `disabled` items (`aria-disabled`) stay visible, focusable and openable but cannot be chosen; `TreeViewItemDescription` says why.
  - Names wrap, never truncated, so a five-level tree reads at 320px and at 200% zoom. No new tokens.

- Updated dependencies [da52021]
  - @code-sherpas/pharos-react@3.1.0

## 0.0.27

### Patch Changes

- Updated dependencies [6839aff]
  - @code-sherpas/pharos-react@3.0.2

## 0.0.26

### Patch Changes

- Updated dependencies [bcf1c5c]
  - @code-sherpas/pharos-react@3.0.1

## 0.0.25

### Patch Changes

- Updated dependencies [f482f04]
- Updated dependencies [f482f04]
  - @code-sherpas/pharos-react@3.0.0

## 0.0.24

### Patch Changes

- Updated dependencies [3a2650a]
  - @code-sherpas/pharos-react@2.4.0

## 0.0.23

### Patch Changes

- Updated dependencies [86f3e9f]
  - @code-sherpas/pharos-react@2.3.0

## 0.0.22

### Patch Changes

- Updated dependencies [c2baf46]
  - @code-sherpas/pharos-react@2.2.0

## 0.0.21

### Patch Changes

- Updated dependencies [fb5970e]
  - @code-sherpas/pharos-react@2.1.1

## 0.0.20

### Patch Changes

- Updated dependencies [628c1df]
  - @code-sherpas/pharos-react@2.1.0

## 0.0.19

### Patch Changes

- Updated dependencies [b28482c]
- Updated dependencies [069f9da]
  - @code-sherpas/pharos-react@2.0.1

## 0.0.18

### Patch Changes

- Updated dependencies [6e8766b]
  - @code-sherpas/pharos-react@2.0.0

## 0.0.17

### Patch Changes

- Updated dependencies [fc48d8f]
  - @code-sherpas/pharos-react@1.1.1

## 0.0.16

### Patch Changes

- Updated dependencies [5f4b5be]
- Updated dependencies [aed4687]
- Updated dependencies [238145b]
  - @code-sherpas/pharos-react@1.1.0

## 0.0.15

### Patch Changes

- Updated dependencies [c7ae780]
  - @code-sherpas/pharos-react@1.0.3

## 0.0.14

### Patch Changes

- Updated dependencies [820eeb3]
  - @code-sherpas/pharos-react@1.0.2

## 0.0.13

### Patch Changes

- Updated dependencies [a8a2226]
  - @code-sherpas/pharos-react@1.0.1

## 0.0.12

### Patch Changes

- Updated dependencies [195c5b1]
  - @code-sherpas/pharos-react@1.0.0

## 0.0.11

### Patch Changes

- Updated dependencies [f194e9c]
  - @code-sherpas/pharos-react@0.21.1

## 0.0.10

### Patch Changes

- Updated dependencies [b12d3b9]
  - @code-sherpas/pharos-react@0.21.0

## 0.0.9

### Patch Changes

- Updated dependencies [aeb6a34]
  - @code-sherpas/pharos-react@0.20.3

## 0.0.8

### Patch Changes

- Updated dependencies [3a5656c]
  - @code-sherpas/pharos-react@0.20.2

## 0.0.7

### Patch Changes

- Updated dependencies [51776a5]
  - @code-sherpas/pharos-react@0.20.1

## 0.0.6

### Patch Changes

- Updated dependencies [edb7de3]
  - @code-sherpas/pharos-react@0.20.0

## 0.0.5

### Patch Changes

- Updated dependencies [9781926]
  - @code-sherpas/pharos-react@0.19.0

## 0.0.4

### Patch Changes

- Updated dependencies [414d5a0]
  - @code-sherpas/pharos-react@0.18.0

## 0.0.3

### Patch Changes

- Updated dependencies [c443585]
  - @code-sherpas/pharos-react@0.17.0

## 0.0.2

### Patch Changes

- Updated dependencies [330128c]
  - @code-sherpas/pharos-react@0.16.0

## 0.0.1

### Patch Changes

- Updated dependencies [ae08347]
  - @code-sherpas/pharos-react@0.15.0
