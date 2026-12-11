#!/usr/bin/env bash
#
# Runs the consumer harness's flows (examples/saas-demo/e2e) in its five
# Playwright profiles — Chrome, Safari and Firefox on a desktop, an iPhone
# emulated in WebKit and an Android phone emulated in Chromium
# (examples/saas-demo/playwright.config.ts) — inside the pinned container: the
# official Playwright image of the same version as the `playwright` package in
# pnpm-lock.yaml, which carries the three engines that version drives. It is
# the same image as the story and visual tests (scripts/visual-tests.sh
# --print-image), so a run on any machine gives the same result as CI.
#
#   bash scripts/consumer-e2e.sh                       # the five profiles (pnpm test:e2e)
#   bash scripts/consumer-e2e.sh --project=iphone      # one profile
#   bash scripts/consumer-e2e.sh --minimum-peers       # with the lowest peers Pharos declares
#
# Anything else is passed on to Playwright, e.g. one spec file (before
# --project, which would take the file for another profile's name):
#   pnpm test:e2e e2e/dialog.spec.ts --project=desktop-firefox
#
# It builds what an external consumer installs and installs it as one does:
# the library's dist/, packed by `pnpm pack` into the tarball npm would
# receive, and the demo, copied outside the repository with that tarball
# installed in place of `workspace:*` (scripts/packed-consumer.sh). So leaving
# out of the `files` field of package.json what a consumer's build, types or
# pages use fails here, before it is published. The demo is typechecked and built against the tarball, and
# Playwright serves the built demo (vite preview), as CI does. Through Docker,
# the builds and installs live in memory for the run: the host's own dist/
# and node_modules are never touched. When a flow fails, the report is left
# in examples/saas-demo/playwright-report/.
#
# With --minimum-peers, the demo is installed with the lowest versions of the
# peers Pharos declares instead of the locked ones — React 19.0.0 and Base UI
# 1.6.0 today (scripts/packed-consumer.sh --minimum-peers) — so the flows
# prove the bottom of the range `peerDependencies` promises.
#
# CI runs each profile as its own check (.github/workflows/ci.yml, job
# `consumer-e2e`), calling this script with --in-container --project=<name>,
# and once more per profile with --minimum-peers.

set -euo pipefail

repo_root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
ENGINES=(chromium webkit firefox)

IMAGE=$(bash "$repo_root/scripts/visual-tests.sh" --print-image)
PLAYWRIGHT_VERSION=${IMAGE#mcr.microsoft.com/playwright:v}
PLAYWRIGHT_VERSION=${PLAYWRIGHT_VERSION%-noble}

in_container=false
minimum_peers=()
playwright_args=()
for arg in "$@"; do
  case "$arg" in
    --in-container) in_container=true ;;
    --minimum-peers) minimum_peers=(--minimum-peers) ;;
    *) playwright_args+=("$arg") ;;
  esac
done

# The container must carry the exact browser builds the demo's playwright
# drives: a different image would run other engines than CI.
check_pinned_versions() {
  local demo=$1 playwright_dir installed
  # The playwright the demo's @playwright/test runs: installed next to it.
  playwright_dir=$(cd "$demo" && node -p "
    const path = require('path');
    const test = path.dirname(require.resolve('@playwright/test/package.json'));
    path.dirname(require.resolve('playwright/package.json', { paths: [test] }))")
  installed=$(node -p "require('$playwright_dir/package.json').version")
  if [[ "$installed" != "$PLAYWRIGHT_VERSION" ]]; then
    echo "error: examples/saas-demo has playwright $installed but pnpm-lock.yaml pins $PLAYWRIGHT_VERSION for the library." >&2
    exit 1
  fi
  local engine revision
  for engine in "${ENGINES[@]}"; do
    # playwright-core is playwright's dependency, installed next to it, and
    # it does not export browsers.json: read the file from there.
    revision=$(ENGINE="$engine" node -p "
      const path = require('path');
      const core = path.join('$playwright_dir', '..', 'playwright-core');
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
  # As CI: the built demo served with `vite preview`, one retry that does not
  # turn a flaky flow green, no `.only`.
  export CI=${CI:-true}
  # On PATH, because Playwright starts the demo's server with `pnpm preview`.
  # shellcheck source=scripts/container-pnpm.sh
  source "$repo_root/scripts/container-pnpm.sh"
  put_pinned_pnpm_on_path "$repo_root"
  # The library alone: the demo is installed from its tarball below.
  pnpm install --frozen-lockfile --filter @code-sherpas/pharos-react
  # dist/, with the published types checked, then the tarball `pnpm pack`
  # makes of it installed in a copy of the demo outside the repository.
  pnpm build
  local packed=/tmp/packed-consumer
  bash scripts/packed-consumer.sh "${minimum_peers[@]}" examples/saas-demo "$packed"
  local demo="$packed/workspace/examples/saas-demo"
  check_pinned_versions "$demo"
  cd "$demo"
  # The published types too: the demo and its flows compile against them.
  pnpm typecheck
  pnpm build
  # The report where it always was, in the repository's examples/saas-demo.
  PLAYWRIGHT_HTML_OUTPUT_DIR="$repo_root/examples/saas-demo/playwright-report" \
    pnpm exec playwright test "${playwright_args[@]}"
}

run_through_docker() {
  if ! command -v docker >/dev/null 2>&1; then
    echo "error: the consumer harness runs in Docker ($IMAGE), and \`docker\` is not on PATH." >&2
    exit 2
  fi
  # The mount points must exist, or Docker creates them on the host as root.
  mkdir -p "$repo_root/dist"
  # As in scripts/visual-tests.sh: the repository is mounted as is and the
  # container runs as the host user. node_modules, pnpm's store, dist/, the
  # tarball and the demo's copy (under /tmp) live in memory (tmpfs) for the
  # run, so the host's own install and dist/ are never touched and nothing
  # but the report is left behind.
  docker run --rm --init --ipc=host \
    --name "pharos-react-consumer-e2e-$$" \
    --user "$(id -u):$(id -g)" \
    -e CI="${CI:-}" \
    -e HOME=/tmp/home \
    -e npm_config_store_dir=/tmp/pnpm-store \
    --tmpfs /work/node_modules:rw,exec,mode=1777,size=4g \
    --tmpfs /work/dist:rw,mode=1777,size=1g \
    --tmpfs /tmp:rw,exec,mode=1777,size=4g \
    -v "$repo_root:/work" \
    -w /work \
    "$IMAGE" \
    bash scripts/consumer-e2e.sh --in-container "${minimum_peers[@]}" "${playwright_args[@]}"
}

if [[ "$in_container" == true ]]; then
  run_in_container
else
  run_through_docker
fi
