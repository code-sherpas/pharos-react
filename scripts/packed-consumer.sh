#!/usr/bin/env bash
#
# Installs one of the consumer harnesses (examples/saas-demo, examples/next-rsc)
# the way an external consumer installs Pharos: from the tarball `pnpm pack`
# makes, which is what `changeset publish` uploads to npm — only what the
# `files` field of package.json lets in, with the package.json a consumer
# receives. Not from the workspace link to the repository's dist/, which
# would also see every file `files` leaves out.
#
#   bash scripts/packed-consumer.sh [--minimum-peers] <example> <destination>
#   bash scripts/packed-consumer.sh examples/saas-demo /tmp/packed-consumer
#
# The library must be built first (`pnpm build`), and pnpm must be on PATH.
# The harness is copied, outside the repository, to
# <destination>/workspace/<example>, with the tarball installed in place of
# `workspace:*`; build it and run its flows from there. The repository's own
# files, pnpm-lock.yaml and node_modules are never touched, so `pnpm dev:demo`
# and Dependabot keep the workspace link.
#
# Everything else the harness depends on is installed at the exact version
# pnpm-lock.yaml locks: the copy carries the repository's lockfile, and the
# install only adds the tarball's entry to it. The script checks that and
# fails if anything else moved: a direct dependency of the harness, or any
# package installed at all. Then it compiles the library's own type smoke
# checks against the tarball, as a consumer's TypeScript reads it.
#
# With --minimum-peers, the harness depends instead on the lowest versions of
# the peers Pharos declares (react and react-dom, @base-ui/react,
# @code-sherpas/pharos-tokens, and the type packages of that React major —
# scripts/minimum-peers.mjs), as a consumer at the bottom of the range has
# them. Those, and what they need, move away from pnpm-lock.yaml; the script
# checks that every other direct dependency of the harness did not, and that
# each peer resolved to its lowest version and to no other, so the library
# from the tarball runs against them too.

set -euo pipefail

repo_root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
steps="$repo_root/scripts/packed-consumer.mjs"
minimum_steps="$repo_root/scripts/minimum-peers.mjs"

minimum_peers=false
if [[ "${1:-}" == --minimum-peers ]]; then
  minimum_peers=true
  shift
fi
if [[ $# -ne 2 ]]; then
  echo "usage: bash scripts/packed-consumer.sh [--minimum-peers] <example, e.g. examples/saas-demo> <destination>" >&2
  exit 2
fi
example=${1%/}
destination=$2
if [[ ! -f "$repo_root/$example/package.json" ]]; then
  echo "error: $example is not a consumer harness of this repository (no $example/package.json)." >&2
  exit 2
fi
if [[ ! -f "$repo_root/dist/index.js" ]]; then
  echo "error: the library is not built (no dist/index.js): run \`pnpm build\` first." >&2
  exit 2
fi

destination=$(realpath -m "$destination")
case "$destination/" in
  "$repo_root"/*)
    echo "error: the destination must be outside the repository ($destination): inside it, pnpm would see the repository's workspace." >&2
    exit 2
    ;;
esac

pack_dir="$destination/pack"
workspace="$destination/workspace"
consumer="$workspace/$example"
rm -rf "$pack_dir" "$workspace"
mkdir -p "$pack_dir" "$consumer"

# What `changeset publish` uploads: `pnpm pack` applies `files`, the
# `publishConfig` overrides and the same rules as `pnpm publish`.
(cd "$repo_root" && pnpm pack --pack-destination "$pack_dir" >/dev/null)
tarballs=("$pack_dir"/*.tgz)
if [[ ${#tarballs[@]} -ne 1 || ! -f "${tarballs[0]}" ]]; then
  echo "error: \`pnpm pack\` did not leave exactly one tarball in $pack_dir." >&2
  exit 1
fi
tarball=${tarballs[0]}

# A workspace of its own, outside the repository, with the harness as its only
# package. Its root keeps what pnpm-lock.yaml was resolved with — the pnpm
# version, the overrides and the packages allowed to build — and nothing else,
# so installing it installs the harness and none of the library's tooling.
cp "$repo_root/pnpm-lock.yaml" "$repo_root/.npmrc" "$workspace/"
printf "packages:\n  - '%s'\n" "$example" >"$workspace/pnpm-workspace.yaml"
node "$steps" root-manifest "$repo_root/package.json" "$workspace/package.json"

# The harness's own files, without what a run or an install left behind.
tar -C "$repo_root/$example" \
  --exclude=./node_modules --exclude=./dist --exclude=./.next \
  --exclude=./playwright-report --exclude=./test-results \
  -cf - . | tar -C "$consumer" -xf -

# The library from the tarball instead of `workspace:*`.
node "$steps" use-tarball "$consumer/package.json" "$tarball"
# The peers at their lowest declared versions, instead of the locked ones.
if [[ "$minimum_peers" == true ]]; then
  node "$minimum_steps" apply "$repo_root/package.json" "$consumer/package.json"
fi

harness_name=$(node -p "require('$consumer/package.json').name")
# Not frozen: the lockfile gains the tarball's entry (and, with
# --minimum-peers, the lowest peers'). Every other entry is kept as locked,
# which the checks below confirm.
(cd "$workspace" && pnpm install --no-frozen-lockfile --filter "$harness_name")

if [[ "$minimum_peers" == true ]]; then
  # Every direct dependency of the harness but the peers is the version
  # pnpm-lock.yaml locks, and every peer is its lowest version, alone.
  node "$steps" check-direct "$example" "$repo_root/pnpm-lock.yaml" "$workspace/pnpm-lock.yaml" \
    "$(node "$minimum_steps" versions "$repo_root/package.json")"
  node "$minimum_steps" check "$repo_root/package.json" "$workspace"
else
  # Nothing else moved: every direct dependency of the harness, and every
  # package installed at all, is the version pnpm-lock.yaml locks.
  node "$steps" check-lockfile "$example" "$repo_root/pnpm-lock.yaml" "$workspace/pnpm-lock.yaml"
fi

# And the library the harness resolves is the tarball's copy, not a link back
# to the repository.
resolved=$(realpath "$consumer/node_modules/@code-sherpas/pharos-react")
case "$resolved" in
  "$repo_root"/*)
    echo "error: $example resolves @code-sherpas/pharos-react to the repository ($resolved), not to the tarball." >&2
    exit 1
    ;;
esac
# The published types, checked as a consumer's TypeScript reads them: the
# library's own smoke checks of its public surface (tests/dist-types-smoke.ts,
# what `pnpm verify:dist-types` runs on dist/) and of its stylesheet entry
# point (tests/types/css-entry-point.ts), compiled here against the tarball,
# with no bundler types that would declare every `*.css` for it. The surface
# check imports ../dist/ directly; here it imports what each file is
# published as, through the package's `exports`.
types_check="$consumer/.published-types"
mkdir -p "$types_check"
sed -e "s#'\.\./dist/index\.js'#'@code-sherpas/pharos-react'#" \
  -e "s#'\.\./dist/[a-z]*/\([A-Za-z]*\)\.js'#'@code-sherpas/pharos-react/\1'#" \
  "$repo_root/tests/dist-types-smoke.ts" >"$types_check/dist-types-smoke.ts"
if grep -q "'\.\./" "$types_check/dist-types-smoke.ts"; then
  echo "error: tests/dist-types-smoke.ts imports a relative path this script does not map to the package:" >&2
  grep -n "'\.\./" "$types_check/dist-types-smoke.ts" >&2
  exit 1
fi
cp "$repo_root/tests/types/css-entry-point.ts" "$types_check/"
cat >"$types_check/tsconfig.json" <<'JSON'
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "jsx": "react-jsx",
    "strict": true,
    "skipLibCheck": true,
    "noEmit": true,
    "types": [],
    "noUncheckedSideEffectImports": true
  },
  "include": ["dist-types-smoke.ts", "css-entry-point.ts"]
}
JSON
(cd "$consumer" && pnpm exec tsc -p .published-types/tsconfig.json)

echo "$example installed from $(basename "$tarball") in $consumer"
