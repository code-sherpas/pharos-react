#!/usr/bin/env bash
#
# Runs the visual tests — every story captured and compared with its reference
# PNG in tests/visual/references/ — inside the pinned container: the official
# Playwright image of the same version as the `playwright` package in
# pnpm-lock.yaml. References are generated only there, so a run on any machine
# gives the same pixels as CI.
#
#   bash scripts/visual-tests.sh            # compare (pnpm test:visual)
#   bash scripts/visual-tests.sh --update   # rewrite the references (pnpm test:visual:update)
#
# Anything else is passed on to Vitest, e.g. one stories file:
#   pnpm test:visual src/components/Button.stories.tsx
#
# CI already runs inside that image (.github/workflows/ci.yml, job
# `visual-tests`) and calls this script with --in-container.
#
# Bumping Playwright: change PLAYWRIGHT_VERSION here and the `container.image`
# of the `visual-tests` job in ci.yml, then run --update and commit what moved.

set -euo pipefail

PLAYWRIGHT_VERSION=1.61.1
IMAGE="mcr.microsoft.com/playwright:v${PLAYWRIGHT_VERSION}-noble"

in_container=false
update=false
vitest_extra=()
for arg in "$@"; do
  case "$arg" in
    --in-container) in_container=true ;;
    --update) update=true ;;
    *) vitest_extra+=("$arg") ;;
  esac
done

repo_root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)

check_pinned_versions() {
  local installed
  installed=$(node -p "require('playwright/package.json').version")
  if [[ "$installed" != "$PLAYWRIGHT_VERSION" ]]; then
    echo "error: pnpm-lock.yaml installs playwright $installed but the visual tests are pinned to $PLAYWRIGHT_VERSION." >&2
    echo "       Set PLAYWRIGHT_VERSION in scripts/visual-tests.sh and the visual-tests container image in" >&2
    echo "       .github/workflows/ci.yml to $installed, then run \`pnpm test:visual:update\` and commit the references." >&2
    exit 1
  fi
  local revision
  # playwright-core is playwright's dependency, installed next to it, and it
  # does not export browsers.json: read the file from there.
  revision=$(node -p "
    const path = require('path');
    const core = path.join(path.dirname(require.resolve('playwright/package.json')), '..', 'playwright-core');
    const { browsers } = JSON.parse(require('fs').readFileSync(path.join(core, 'browsers.json'), 'utf8'));
    browsers.find(function isChromium(browser) { return browser.name === 'chromium'; }).revision")
  if [[ ! -d "${PLAYWRIGHT_BROWSERS_PATH:-/ms-playwright}/chromium-$revision" ]]; then
    echo "error: this container does not carry the Chromium playwright $installed expects (chromium-$revision)." >&2
    echo "       The container image must be $IMAGE." >&2
    exit 1
  fi
}

run_in_container() {
  cd "$repo_root"
  export COREPACK_ENABLE_DOWNLOAD_PROMPT=0 HUSKY=0 npm_config_update_notifier=false
  # Only the library's own dependencies: the examples/ apps play no part here.
  corepack pnpm install --frozen-lockfile --filter @code-sherpas/pharos-react
  check_pinned_versions
  # Filters go before the options: `--update` takes an optional value and
  # would swallow a file name that followed it.
  local vitest_args=(run "${vitest_extra[@]}" --project visual)
  if [[ "$update" == true ]]; then
    vitest_args+=(--update)
  fi
  corepack pnpm exec vitest "${vitest_args[@]}"
}

run_through_docker() {
  if ! command -v docker >/dev/null 2>&1; then
    echo "error: the visual tests run in Docker ($IMAGE), and \`docker\` is not on PATH." >&2
    exit 2
  fi
  local inner=(bash scripts/visual-tests.sh --in-container)
  if [[ "$update" == true ]]; then
    inner+=(--update)
  fi
  # The repository is mounted as is and the container runs as the host user,
  # so the references it writes are the user's. node_modules and pnpm's store
  # live in memory (tmpfs) for the run: the container installs Linux
  # dependencies of its own, never touches the host's, and leaves nothing
  # behind when it exits.
  docker run --rm --init --ipc=host \
    --name "pharos-react-visual-$$" \
    --user "$(id -u):$(id -g)" \
    -e CI="${CI:-}" \
    -e HOME=/tmp/home \
    -e npm_config_store_dir=/tmp/pnpm-store \
    --tmpfs /work/node_modules:rw,exec,mode=1777,size=4g \
    --tmpfs /tmp:rw,exec,mode=1777,size=4g \
    -v "$repo_root:/work" \
    -w /work \
    "$IMAGE" \
    "${inner[@]}" "${vitest_extra[@]}"
}

if [[ "$in_container" == true ]]; then
  run_in_container
else
  run_through_docker
fi
