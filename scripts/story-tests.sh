#!/usr/bin/env bash
#
# Runs every story's interaction (`play`) and accessibility check (axe) in the
# three browser engines people use — Chromium, WebKit and Firefox (Gecko) —
# inside the pinned container: the official Playwright image of the same
# version as the `playwright` package in pnpm-lock.yaml, which carries the
# three engines that version drives. It is the same image the visual tests
# use (scripts/visual-tests.sh --print-image), so a run on any machine gives
# the same result as CI.
#
#   bash scripts/story-tests.sh                    # the three engines (pnpm test:storybook)
#   bash scripts/story-tests.sh --browser webkit   # one engine: chromium, webkit or firefox
#   bash scripts/story-tests.sh --minimum-peers    # with the lowest peers Pharos declares
#
# Anything else is passed on to Vitest, e.g. one stories file:
#   pnpm test:storybook --browser firefox src/components/Dialog.stories.tsx
#
# Each engine is a Vitest project of its own — `storybook (chromium)`,
# `storybook (webkit)`, `storybook (firefox)` (vitest.config.ts) — and CI
# runs each one as its own check (.github/workflows/ci.yml, job
# `story-tests`), calling this script with --in-container --browser <engine>,
# and once more per engine with --minimum-peers: the stories run in a copy of
# the library installed with the lowest versions of the peers it declares —
# React 19.0.0 and Base UI 1.6.0 today — instead of the locked ones
# (scripts/minimum-peers.sh).

set -euo pipefail

repo_root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
ENGINES=(chromium webkit firefox)

IMAGE=$(bash "$repo_root/scripts/visual-tests.sh" --print-image)
PLAYWRIGHT_VERSION=${IMAGE#mcr.microsoft.com/playwright:v}
PLAYWRIGHT_VERSION=${PLAYWRIGHT_VERSION%-noble}

in_container=false
minimum_peers=false
engines=()
vitest_extra=()
expect_browser=false
for arg in "$@"; do
  if [[ "$expect_browser" == true ]]; then
    engines+=("$arg")
    expect_browser=false
    continue
  fi
  case "$arg" in
    --in-container) in_container=true ;;
    --minimum-peers) minimum_peers=true ;;
    --browser) expect_browser=true ;;
    --browser=*) engines+=("${arg#--browser=}") ;;
    *) vitest_extra+=("$arg") ;;
  esac
done
if [[ "$expect_browser" == true ]]; then
  echo "error: --browser needs an engine: ${ENGINES[*]}." >&2
  exit 2
fi
if [[ ${#engines[@]} -eq 0 ]]; then
  engines=("${ENGINES[@]}")
fi
for engine in "${engines[@]}"; do
  if [[ ! " ${ENGINES[*]} " == *" $engine "* ]]; then
    echo "error: unknown engine '$engine'. Use one of: ${ENGINES[*]}." >&2
    exit 2
  fi
done

# The container must carry the exact browser builds the installed playwright
# drives: a different image would run other engines than CI.
check_pinned_versions() {
  local installed
  installed=$(node -p "require('playwright/package.json').version")
  if [[ "$installed" != "$PLAYWRIGHT_VERSION" ]]; then
    echo "error: node_modules has playwright $installed but pnpm-lock.yaml pins $PLAYWRIGHT_VERSION." >&2
    exit 1
  fi
  local engine revision
  for engine in "${engines[@]}"; do
    # playwright-core is playwright's dependency, installed next to it, and
    # it does not export browsers.json: read the file from there.
    revision=$(ENGINE="$engine" node -p "
      const path = require('path');
      const core = path.join(path.dirname(require.resolve('playwright/package.json')), '..', 'playwright-core');
      const { browsers } = JSON.parse(require('fs').readFileSync(path.join(core, 'browsers.json'), 'utf8'));
      browsers.find(function isEngine(browser) { return browser.name === process.env.ENGINE; }).revision")
    if [[ ! -d "${PLAYWRIGHT_BROWSERS_PATH:-/ms-playwright}/$engine-$revision" ]]; then
      echo "error: this container does not carry the $engine playwright $installed expects ($engine-$revision)." >&2
      echo "       The container image must be $IMAGE." >&2
      exit 1
    fi
  done
}

run_in_container() {
  cd "$repo_root"
  export HUSKY=0 npm_config_update_notifier=false
  # shellcheck source=scripts/container-pnpm.sh
  source "$repo_root/scripts/container-pnpm.sh"
  put_pinned_pnpm_on_path "$repo_root"
  # Only the library's own dependencies: the examples/ apps play no part here.
  pnpm install --frozen-lockfile --filter @code-sherpas/pharos-react
  if [[ "$minimum_peers" == true ]]; then
    # A copy of the library with the lowest peers, run from there.
    local copy=/tmp/minimum-peers
    bash scripts/minimum-peers.sh copy "$copy"
    cd "$copy"
  fi
  check_pinned_versions
  local vitest_args=(run "${vitest_extra[@]}")
  local engine
  for engine in "${engines[@]}"; do
    vitest_args+=(--project "storybook ($engine)")
  done
  pnpm exec vitest "${vitest_args[@]}"
}

run_through_docker() {
  if ! command -v docker >/dev/null 2>&1; then
    echo "error: the story tests run in Docker ($IMAGE), and \`docker\` is not on PATH." >&2
    exit 2
  fi
  local inner=(bash scripts/story-tests.sh --in-container)
  if [[ "$minimum_peers" == true ]]; then
    inner+=(--minimum-peers)
  fi
  local engine
  for engine in "${engines[@]}"; do
    inner+=(--browser "$engine")
  done
  # As in scripts/visual-tests.sh: the repository is mounted as is, the
  # container runs as the host user, and node_modules and pnpm's store live in
  # memory (tmpfs) for the run, so the host's own install is never touched and
  # nothing is left behind when it exits.
  docker run --rm --init --ipc=host \
    --name "pharos-react-stories-$$" \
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
