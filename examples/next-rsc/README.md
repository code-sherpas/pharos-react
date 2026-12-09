# `@examples/next-rsc` — RSC consumer harness

A minimal **Next.js App Router** app that consumes the built Pharos artifact
(`dist/` + `styles.css` + `pharos-tokens/css`) exactly like an external
consumer. In the repository it depends on it via `workspace:*`; CI installs the
tarball `pnpm pack` makes instead — what npm would receive — in a copy of it
outside the repository (`scripts/packed-consumer.sh`), so leaving out of the
`files` field what this app's build or pages use fails it before it is
published. Its job is to be the **regression net for the per-component
`"use client"` boundaries** introduced in #80 — a layer the Vite `saas-demo`
harness **structurally cannot see** (Vite has no server/client boundary).

## What it proves

`next build` compiles and prerenders:

- **`app/page.tsx` (Server Component)** renders the six **stateless** atoms
  (`Badge`, `Card`, `Input`, `Separator`, `Textarea`, `Spinner`) directly on the
  server, imported through their #80 deep-import subpaths. If any atom regressed
  into needing a client boundary (a hook/context added without `"use client"`,
  or the build dropping per-file directives), this route fails to prerender and
  `next build` errors.
- **`app/ClientPanel.tsx` (`"use client"`)** renders the client atoms — hooks,
  context, Base UI primitives — including `Avatar` and `Combobox`, the two atoms
  that call `createContext` at module scope (the original D14 RSC crash).

- **`app/streamed/` (a page streamed beside a `SidePanel`)**: a shell wrapped
  by `<SidePanel>` and a page that arrives later inside the Suspense boundary
  of `loading.tsx`. `e2e/streamed.spec.ts` checks, on a phone and on a
  desktop, that the page hydrates from the HTML the server streamed instead of
  being rendered again in the browser.

So a green `next build` means: stateless atoms are server-renderable, client
atoms carry their directive, and the deep-import subpaths resolve under Next's
resolver.

## Run

```bash
# from the repo root — build the library first (the consumer contract):
pnpm build
pnpm --filter @examples/next-rsc build   # === the RSC regression net
```

To run it against the tarball, as CI does:

```bash
pnpm build
bash scripts/packed-consumer.sh examples/next-rsc /tmp/packed-consumer
cd /tmp/packed-consumer/workspace/examples/next-rsc && pnpm build
```

CI runs this as the `rsc-consumer` job (PR-gating; like the other harnesses it
never gates an npm publish). Never published.
