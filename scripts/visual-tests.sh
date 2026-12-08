#!/usr/bin/env bash
#
# Runs the visual tests — every story captured in Chromium, WebKit and Firefox
# and compared with that engine's reference PNG in tests/visual/references/
# (`<story>__<mode>[__<state>]__<engine>.png`) — inside the pinned container:
# the official Playwright image of the same version as the `playwright`
# package in pnpm-lock.yaml, which carries the three engines that version
# drives. References are generated only there, so a run on any machine gives
# the same pixels as CI.
#
#   bash scripts/visual-tests.sh                   # compare, three engines (pnpm test:visual)
#   bash scripts/visual-tests.sh --update          # rewrite the references of the three
#                                                  # engines and delete the orphans
#                                                  # (pnpm test:visual:update)
#   bash scripts/visual-tests.sh --browser webkit  # one engine: chromium, webkit or firefox
#   bash scripts/visual-tests.sh --print-image     # print the pinned image and exit
#
# Anything else is passed on to Vitest, e.g. one stories file:
#   pnpm test:visual --browser firefox src/components/Button.stories.tsx
#
# Orphan references (no story or mode captures them any more) are only looked
# for, and deleted by --update, when no file or filter is passed: a run of
# part of the stories cannot tell an orphan from a story it did not run. A run
# judges the references of the engines it ran, and any whose name ends in no
# engine.
#
# When something fails, visual-test-results/<reference>/ holds the actual
# capture, the reference and the difference (tests/visual/reporter.ts).
#
# CI runs inside the same image (.github/workflows/ci.yml, job `visual-tests`,
# one check per engine, and .github/workflows/update-visual-references.yml,
# the three engines at once), which it takes from --print-image, and calls
# this script with --in-container.
#
# The image follows pnpm-lock.yaml: bumping Playwright there (by hand or by
# Dependabot) moves the image here and in CI with it; then regenerate the
# references (--update, or the `update-visual-references` label) and commit
# what moved.

set -euo pipefail

repo_root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)

# The `playwright` version the lockfile installs for the library itself (the
# root importer), read without installing anything so CI can pick the
# container image before it starts it.
lockfile_playwright_version() {
  awk '
    /^importers:/ { in_importers = 1; next }
    in_importers && /^[^ ]/ { in_importers = 0 }
    in_importers && /^  [^ ]/ { in_root = ($0 == "  .:"); want = 0 }
    in_importers && in_root && /^      playwright:$/ { want = 1; next }
    want && /^        version:/ { sub(/\(.*/, "", $2); print $2; exit }
  ' "$repo_root/pnpm-lock.yaml"
}

PLAYWRIGHT_VERSION=$(lockfile_playwright_version)
if [[ -z "$PLAYWRIGHT_VERSION" ]]; then
  echo "error: could not read the playwright version of the root importer in pnpm-lock.yaml." >&2
  exit 1
fi
IMAGE="mcr.microsoft.com/playwright:v${PLAYWRIGHT_VERSION}-noble"
ENGINES=(chromium webkit firefox)

in_container=false
update=false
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
    --print-image)
      echo "$IMAGE"
      exit 0
      ;;
    --in-container) in_container=true ;;
    --update) update=true ;;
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
  check_pinned_versions
  # Filters go before the options: `--update` takes an optional value and
  # would swallow a file name that followed it.
  local vitest_args=(run "${vitest_extra[@]}")
  local engine
  for engine in "${engines[@]}"; do
    vitest_args+=(--project "visual ($engine)")
  done
  vitest_args+=(--reporter=default --reporter=./tests/visual/reporter.ts)
  if [[ "$update" == true ]]; then
    vitest_args+=(--update)
  fi
  if [[ ${#vitest_extra[@]} -eq 0 ]]; then
    export PHAROS_VISUAL_WHOLE_SUITE=1
  fi
  pnpm exec vitest "${vitest_args[@]}"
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
  local engine
  for engine in "${engines[@]}"; do
    inner+=(--browser "$engine")
  done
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
