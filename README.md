# @code-sherpas/pharos-react

React component library for Code Sherpas. Consumes
[`@code-sherpas/pharos-tokens`](https://github.com/code-sherpas/pharos-tokens)
as a peer dependency. Built with Vite library mode, React 19 and CSS Modules.
The published bundle ships zero Tailwind, zero PostCSS preflight and zero
global resets — see Decision D9 in [the master plan](https://app.notion.com/p/38c1751eee108174b5b0ea1633c773ed) (Notion).

Part of **Pharos**, Code Sherpas' design system: its visual direction and the
values of every token are decided in the
[Pharos design system artifact](https://claude.ai/artifact/AzsXQ2SHXhPJ9BhRSoGTbV),
the components here and the tokens in [`pharos-tokens`](https://github.com/code-sherpas/pharos-tokens), and the program's documentation (decisions, roadmap,
[quality standard](https://app.notion.com/p/3fa1751eee1081debcc6db3ac657e3ac))
lives in Notion → [Programa Pharos](https://app.notion.com/p/38c1751eee1081a3834ff68c3485c03c).

## What's in this package

This package provides the **React component layer** of Code Sherpas's design
system. It does not define design values — those live in `pharos-tokens`.

## Installation

```bash
pnpm add @code-sherpas/pharos-react @code-sherpas/pharos-tokens
# or npm / yarn
```

`@code-sherpas/pharos-tokens` is a peer dependency and must be installed
explicitly alongside this package.

Requirements (peer dependencies), each tested at its lowest version too:

| Package                       | Version                    |
| ----------------------------- | -------------------------- |
| `react`, `react-dom`          | 19 or later                |
| `@base-ui/react`              | 1.6.0 or later, within 1.x |
| `@code-sherpas/pharos-tokens` | 1.4.1 or later, within 1.x |

React 18 is not supported: components take `ref` as an ordinary prop, which
only React 19 passes on. Base UI 1.4 and 1.5 break the focus and
`aria-expanded` of dialogs and menus.

## Usage

```ts
// Root entry file (e.g. main.tsx, app/layout.tsx). Import once.
import '@code-sherpas/pharos-tokens/css'; // CSS variables for the design tokens
import '@code-sherpas/pharos-react/styles.css'; // hashed component styles
```

```tsx
import { Button } from '@code-sherpas/pharos-react';

export function Demo() {
  return <Button intent="primary">Save changes</Button>;
}
```

On a phone, layers keep their content out of the areas the system takes
there — an iPhone's home bar and island — when your app fills the screen:
`<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`.
Without `viewport-fit=cover` the browser keeps the page itself out of those
areas.

A layer's padding — `Dialog`, `AlertDialog`, `Sheet`, `SidePanel` — is set
with its public custom properties, never with `padding`: the pinned header and
footer and the edge shadows derive from the same value, so the panel never
scrolls sideways.

```css
/* 16 px of room on a phone's full-screen dialog; spacing.6 (24 px) when unset. */
.my-dialog[data-pharos-mode='fullscreen'] {
  --pharos-dialog-padding-inline: var(--pharos-spacing-4);
  --pharos-dialog-padding-block: var(--pharos-spacing-4);
}
```

The same for `--pharos-alert-dialog-padding-*`, `--pharos-sheet-padding-*` and
`--pharos-side-panel-padding-*`.

## Rules for consumers

See [the rules for consumers](https://app.notion.com/p/4071751eee1081239c1efa6a8fdde525) in Notion (Programa Pharos), where Pharos keeps its documentation (decision D27).

## Storybook

The live component reference runs on Storybook 10 + `@storybook/react-vite`.

- Hosted: https://pharos-react-storybook.onrender.com, built from `main` by
  Render. A pull request gets its own preview when it carries the
  `render-preview` label, linked from its Render deployment.
- `pnpm storybook` — dev server on port 6006.
- `pnpm build-storybook` — static build to `storybook-static/`.
- `pnpm test:storybook` — every story's `play` and accessibility check (axe)
  in Chromium, WebKit and Firefox, in the official Playwright Docker image of
  the version in `pnpm-lock.yaml` (needs Docker). `--browser <engine>` runs
  one engine.

## Visual tests

Every story is also a visual test: after its `play`, it is captured in
Chromium, WebKit and Firefox and compared with that engine's reference PNG in
`tests/visual/references/` (`<story>__<mode>[__<state>]__<engine>.png`).
The references are generated only in the official Playwright Docker image of
the version in `pnpm-lock.yaml`, so you need Docker:

- `pnpm test:visual` — compare every story with its reference in the three
  engines (what CI's `visual tests`, `visual tests on webkit` and `visual
tests on firefox` checks run, one engine each). It also fails on an orphan
  reference, one no story or mode captures any more. `--browser <engine>`
  runs one engine.
- `pnpm test:visual:update` — rewrite the three engines' references after an
  intended visual change, and delete the orphans, then commit them: the pull
  request's diff shows the old and new captures, and merging it accepts them.

Without Docker, add the `update-visual-references` label to the pull request
(you need write access, and the branch must be in this repository): CI
regenerates the references, commits them to the branch and removes the label.
When a check fails, its summary lists the stories, engines and modes that
differ and the run's `visual-differences-<engine>` artifact has the actual
capture, the reference and the difference of each (locally:
`visual-test-results/`).

A story says how it is captured with its `visual` parameter:

- `{ modes: { phone: { width: 375 } } }` captures it at that width instead of
  the 1200 × 900 base screen (the modes replace `base`, so name it too when
  adding one); a mode with `reducedMotion: true` captures it with
  `prefers-reduced-motion: reduce`, one with `direction: 'rtl'` with
  `dir="rtl"` on the document, and one with
  `safeArea: { top: 59, right: 0, bottom: 34, left: 0 }` with
  `env(safe-area-inset-*)` reporting those areas, as an iPhone's island and
  home bar do — only Chromium can emulate them, so that mode is captured in
  Chromium only;
- `{ states: ['hover', 'focus'] }` also captures it hovered and with keyboard
  focus, in every mode — on the first element the keyboard reaches, or on the
  one `target: '<css selector>'` names;
- `{ threshold: 0.05 }` compares that story with its own colour tolerance
  instead of the global 0.01, and `{ ignore: ['<css selector>'] }` paints the
  matching elements over in every capture so their content is not compared
  (regenerate the reference after adding it);
- `{ disable: true }` does not capture it.

## Contributing

1. `pnpm install`
2. Implement the component under `src/components/<Name>.tsx` plus its
   sibling `src/components/<Name>.module.css` (Decision D9). Export it from
   `src/index.ts`.
3. Add a story alongside: `src/components/<Name>.stories.tsx`.
4. Add tests under `tests/` (Vitest + Testing Library).
5. `pnpm build` — verify the Vite library bundle compiles cleanly.
6. `pnpm build-storybook` — verify stories render.
7. `pnpm test` / `pnpm typecheck` / `pnpm lint` / `pnpm format:check`.
   `pnpm test:storybook`, `pnpm test:visual` and `pnpm test:e2e` (Docker) — and
   `pnpm test:visual:update` when the change is meant to look different.
   `pnpm test:minimum-peers`, and `--minimum-peers` on the story and harness
   commands, run them with the lowest peer versions above.
8. `pnpm changeset` — declare the type of change (patch / minor / major).
9. Open a PR.

## License

MIT. See [LICENSE](./LICENSE).
