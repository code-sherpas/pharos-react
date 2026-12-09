#!/usr/bin/env bash
#
# Installs one of the consumer harnesses (examples/saas-demo, examples/next-rsc)
# the way an external consumer installs Pharos: from the tarball `pnpm pack`
# makes, which is what `changeset publish` uploads to npm — only what the
# `files` field of package.json lets in, with the package.json a consumer
# receives. Not from the workspace link to the repository's dist/, which
# would also see every file `files` leaves out.
#
#   bash scripts/packed-consumer.sh <example> <destination>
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
# fails if any other dependency of the harness moved.

set -euo pipefail

repo_root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
steps="$repo_root/scripts/packed-consumer.mjs"

if [[ $# -ne 2 ]]; then
  echo "usage: bash scripts/packed-consumer.sh <example, e.g. examples/saas-demo> <destination>" >&2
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

harness_name=$(node -p "require('$consumer/package.json').name")
# Not frozen: the lockfile gains the tarball's entry. Every other entry is
# kept as locked, which the check below confirms.
(cd "$workspace" && pnpm install --no-frozen-lockfile --filter "$harness_name")

# Every other dependency of the harness must be the version pnpm-lock.yaml
# locks.
node "$steps" check-lockfile "$example" "$repo_root/pnpm-lock.yaml" "$workspace/pnpm-lock.yaml"

# And the library the harness resolves is the tarball's copy, not a link back
# to the repository.
resolved=$(realpath "$consumer/node_modules/@code-sherpas/pharos-react")
case "$resolved" in
  "$repo_root"/*)
    echo "error: $example resolves @code-sherpas/pharos-react to the repository ($resolved), not to the tarball." >&2
    exit 1
    ;;
esac
echo "$example installed from $(basename "$tarball") in $consumer"
