// The steps of scripts/packed-consumer.sh that read or write JSON and YAML,
// one subcommand each:
//
//   node scripts/packed-consumer.mjs root-manifest <library package.json> <out>
//   node scripts/packed-consumer.mjs use-tarball <harness package.json> <tarball>
//   node scripts/packed-consumer.mjs check-lockfile <example> <locked> <installed>
//
// Each exits non-zero, saying why, when it cannot do its step.

import fs from 'node:fs';

const LIBRARY = '@code-sherpas/pharos-react';

function fail(message) {
  console.error(`error: ${message}`);
  process.exit(1);
}

function readJson(path) {
  return JSON.parse(fs.readFileSync(path, 'utf8'));
}

function writeJson(path, value) {
  fs.writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
}

// The root of the harness's own workspace: what pnpm-lock.yaml was resolved
// with — the pnpm version, the engines, the overrides and the packages
// allowed to build — and none of the library's dependencies or scripts.
function writeRootManifest(libraryManifestPath, outPath) {
  const library = readJson(libraryManifestPath);
  writeJson(outPath, {
    name: 'pharos-react-packed-consumer',
    private: true,
    packageManager: library.packageManager,
    engines: library.engines,
    pnpm: library.pnpm,
  });
}

// The library from the tarball instead of `workspace:*`.
function dependOnTarball(harnessManifestPath, tarballPath) {
  const manifest = readJson(harnessManifestPath);
  if (!manifest.dependencies?.[LIBRARY]) {
    fail(`${harnessManifestPath} does not depend on ${LIBRARY}.`);
  }
  manifest.dependencies[LIBRARY] = `file:${tarballPath}`;
  writeJson(harnessManifestPath, manifest);
}

function isTopLevelOrImporterKey(line) {
  return /^ {0,2}\S/.test(line);
}

function isDependencyKey(line) {
  return /^ {6}\S/.test(line);
}

// pnpm quotes the key, because it starts with @.
function isLibraryKey(line) {
  return line.trim().replace(/^'|':$|:$/g, '') === LIBRARY;
}

// `version: 15.5.29(@babel/core@7.29.0)(…)` → `version: 15.5.29`: the
// version, without the peers it was resolved with. Outside the repository's
// workspace an optional peer only the library's tooling brings (next
// resolving @babel/core) is rightly absent.
function withoutPeers(line) {
  return line.replace(/^( {8}version: [^(]*)\(.*$/, '$1');
}

// The lines of the importer `example` of a pnpm-lock.yaml, without the
// library's entry and with each version stripped of its peers.
function importerWithoutLibrary(lockfilePath, example) {
  const lines = fs.readFileSync(lockfilePath, 'utf8').split('\n');
  const start = lines.indexOf(`  ${example}:`);
  if (start === -1) fail(`${lockfilePath} has no importer ${example}.`);
  const kept = [];
  let inLibraryEntry = false;
  for (const line of lines.slice(start + 1)) {
    if (isTopLevelOrImporterKey(line)) break;
    if (isDependencyKey(line)) inLibraryEntry = isLibraryKey(line);
    if (!inLibraryEntry) kept.push(withoutPeers(line));
  }
  return kept;
}

// The entries of the `packages:` section of a pnpm-lock.yaml — one per
// `name@version`, without peers — as a map from key to its lines.
function lockedPackages(lockfilePath) {
  const lines = fs.readFileSync(lockfilePath, 'utf8').split('\n');
  const start = lines.indexOf('packages:');
  if (start === -1) fail(`${lockfilePath} has no packages section.`);
  const entries = new Map();
  let key = null;
  for (const line of lines.slice(start + 1)) {
    if (/^\S/.test(line)) break;
    if (/^ {2}\S/.test(line)) {
      key = line.trim();
      entries.set(key, []);
    } else if (key !== null && line.trim() !== '') {
      entries.get(key).push(line);
    }
  }
  return entries;
}

function isLibraryPackageKey(key) {
  return key.replace(/^'/, '').startsWith(`${LIBRARY}@`);
}

// Nothing but the library moved away from the repository's pnpm-lock.yaml:
// every direct dependency of the harness is the version it locks, and every
// package installed at all — transitive ones included — is a `name@version`
// it locks, with the same resolution.
function checkLockfile(example, lockedPath, installedPath) {
  const locked = importerWithoutLibrary(lockedPath, example).join('\n');
  const installed = importerWithoutLibrary(installedPath, example).join('\n');
  if (locked !== installed) {
    fail(
      `installing the tarball moved direct dependencies of ${example} away from pnpm-lock.yaml.\n` +
        `locked:\n${locked}\ninstalled:\n${installed}`,
    );
  }
  const lockedEntries = lockedPackages(lockedPath);
  const moved = [];
  for (const [key, lines] of lockedPackages(installedPath)) {
    if (isLibraryPackageKey(key)) continue;
    if (lockedEntries.get(key)?.join('\n') !== lines.join('\n')) moved.push(key);
  }
  if (moved.length > 0) {
    fail(
      `installing the tarball resolved packages pnpm-lock.yaml does not lock:\n${moved.join('\n')}`,
    );
  }
}

const [command, ...args] = process.argv.slice(2);
switch (command) {
  case 'root-manifest':
    writeRootManifest(...args);
    break;
  case 'use-tarball':
    dependOnTarball(...args);
    break;
  case 'check-lockfile':
    checkLockfile(...args);
    break;
  default:
    fail(`unknown step '${command}': root-manifest, use-tarball or check-lockfile.`);
}
