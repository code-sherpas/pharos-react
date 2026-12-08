#!/usr/bin/env bash
#
# Sourced by the scripts that run inside the pinned Playwright container
# (story-tests.sh, visual-tests.sh, consumer-e2e.sh): puts on PATH the pnpm
# `packageManager` in package.json names.
#
# Not through corepack: the image follows the Playwright version in
# pnpm-lock.yaml, and with it the Node it ships. The images of Playwright
# 1.65 and later ship Node 26, which no longer bundles corepack, so a
# Playwright bump would leave every check without pnpm. npm ships with every
# Node, so pnpm comes from it, at the exact version package.json pins.

# Installs that pnpm in a directory of its own and puts its bin first on PATH.
# Fails (non-zero exit) when package.json names no pnpm or npm cannot install
# it.
put_pinned_pnpm_on_path() {
  local repo_root=$1
  local package_manager version prefix
  package_manager=$(node -p "require('$repo_root/package.json').packageManager || ''")
  if [[ "$package_manager" != pnpm@* ]]; then
    echo "error: package.json names no pnpm in packageManager ('$package_manager')." >&2
    return 1
  fi
  # `pnpm@10.33.0` or `pnpm@10.33.0+sha512.…`: the version, without the hash.
  version=${package_manager#pnpm@}
  version=${version%%+*}
  prefix=$(mktemp -d)
  npm install --global --prefix "$prefix" --no-audit --no-fund --loglevel=error "pnpm@$version" >/dev/null
  export PATH="$prefix/bin:$PATH"
}
