#!/usr/bin/env bash
#
# Pharos declares the lowest versions of its peers it works with
# (`peerDependencies` in package.json: react and react-dom >=19,
# @base-ui/react ^1.6.0, @code-sherpas/pharos-tokens ^1.4.1), and everything
# else is tested with the versions pnpm-lock.yaml locks, today's. This
# installs the library with the lowest ones instead — exactly the lowest
# version each range admits (scripts/minimum-peers.mjs), and the type
# packages of that React minor — so the unit tests and the story tests can run
# against what a consumer at the bottom of the range has. The consumer harness
# does the same through scripts/packed-consumer.sh --minimum-peers.
#
#   bash scripts/minimum-peers.sh unit [vitest args]   # build, typecheck and unit tests (pnpm test:minimum-peers)
#   bash scripts/minimum-peers.sh copy <destination>   # just the copy, for the story tests
#
# It works on a copy of the library outside the repository, with its own
# workspace and lockfile: the repository's package.json, pnpm-lock.yaml and
# node_modules are never touched, and Dependabot never sees the lowest
# versions, so it cannot move them. Every other dependency stays at the
# version pnpm-lock.yaml locks, unless a lowest peer needs another one.
# After installing, it checks that every peer resolved to its lowest version
# and to no other: no part of the tree runs today's beside it.

set -euo pipefail

repo_root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
steps="$repo_root/scripts/minimum-peers.mjs"

usage() {
  echo "usage: bash scripts/minimum-peers.sh unit [vitest args] | copy <destination>" >&2
  exit 2
}

# A copy of the library alone — no examples/, which are installed apart —
# at <destination>, installed with its peers at their lowest versions.
copy_with_minimum_peers() {
  local destination
  destination=$(realpath -m "$1")
  case "$destination/" in
    "$repo_root"/*)
      echo "error: the destination must be outside the repository ($destination): inside it, pnpm would see the repository's workspace." >&2
      exit 2
      ;;
  esac
  rm -rf "$destination"
  mkdir -p "$destination"
  # The library's own files, without what an install, a build or a run left
  # behind, the harnesses, nor the visual references no run here compares.
  tar -C "$repo_root" \
    --exclude=./.git --exclude=./node_modules --exclude=./dist --exclude=./examples \
    --exclude=./tests/visual/references --exclude=./visual-test-results \
    --exclude=./.vitest-attachments --exclude=./storybook-static \
    -cf - . | tar -C "$destination" -xf -
  # Its own workspace, with the library as its only package.
  printf "packages:\n  - '.'\n" >"$destination/pnpm-workspace.yaml"
  node "$steps" apply "$repo_root/package.json" "$destination/package.json"
  # Not frozen: the lockfile moves to the lowest peers, and what they need.
  (cd "$destination" && HUSKY=0 pnpm install --no-frozen-lockfile)
  node "$steps" check "$repo_root/package.json" "$destination"
}

[[ $# -ge 1 ]] || usage
command=$1
shift
case "$command" in
  copy)
    [[ $# -eq 1 ]] || usage
    copy_with_minimum_peers "$1"
    ;;
  unit)
    copy=$(mktemp -d "${TMPDIR:-/tmp}/pharos-minimum-peers.XXXXXX")
    trap 'rm -rf "$copy"' EXIT
    copy_with_minimum_peers "$copy"
    # The library builds (with its published-types checks) and its sources
    # and tests compile against the lowest React's types; then the unit tests
    # run against the lowest peers.
    (cd "$copy" && pnpm build && pnpm exec tsc --noEmit && pnpm exec vitest run --project unit "$@")
    ;;
  *) usage ;;
esac
