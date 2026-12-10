// The lowest versions of its peers Pharos declares it works with, taken from
// the `peerDependencies` of the library's package.json — the only place they
// are written, so they move only when that declaration moves, never with a
// Dependabot bump of the versions everything else is tested with.
//
//   node scripts/minimum-peers.mjs versions <library package.json>
//   node scripts/minimum-peers.mjs apply <library package.json> <package.json>
//   node scripts/minimum-peers.mjs check <library package.json> <workspace>
//
// `versions` prints them. `apply` makes a package.json (the library's own, or
// a consumer harness's) depend on them, at exactly that version, wherever it
// already depends on the peer; and on the type packages of the lowest React
// major. `check` fails unless the install that followed resolved every peer to
// its lowest version and to no other one, so no part of the tree still runs the
// current version beside it.
//
// Each exits non-zero, saying why, when it cannot do its step.

import fs from 'node:fs';
import { createRequire } from 'node:module';

// semver lives in the library's own node_modules, next to this script's
// package.json, wherever the script is run from.
const semver = createRequire(new URL('../package.json', import.meta.url))('semver');

// The type packages that follow React's version. They are not peers — a
// consumer brings its own — but a consumer on React 19.0 compiles against
// React 19.0's types, so the library and the published types are checked
// against them too.
const TYPES_OF = { react: '@types/react', 'react-dom': '@types/react-dom' };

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

// Every peer, mapped to the lowest version its declared range admits.
function minimumPeers(libraryManifestPath) {
  const peers = readJson(libraryManifestPath).peerDependencies ?? {};
  const minimum = {};
  for (const [name, range] of Object.entries(peers)) {
    const lowest = semver.validRange(range) ? semver.minVersion(range) : null;
    if (lowest === null) fail(`the peer range of ${name} ('${range}') has no lowest version.`);
    minimum[name] = lowest.version;
  }
  return minimum;
}

// The type packages of the lowest React minor: `~19.0.0` for React 19.0.0,
// the newest types of that minor (they are patched apart from React itself).
function minimumTypes(minimum) {
  const types = {};
  for (const [name, typesName] of Object.entries(TYPES_OF)) {
    if (minimum[name]) {
      types[typesName] = `~${semver.major(minimum[name])}.${semver.minor(minimum[name])}.0`;
    }
  }
  return types;
}

function printVersions(libraryManifestPath) {
  const minimum = minimumPeers(libraryManifestPath);
  console.log(JSON.stringify({ ...minimum, ...minimumTypes(minimum) }, null, 2));
}

const DEPENDENCY_FIELDS = ['dependencies', 'devDependencies'];

// Each peer, and each type package, wherever the manifest already lists it.
function dependOnMinimum(libraryManifestPath, manifestPath) {
  const minimum = minimumPeers(libraryManifestPath);
  const wanted = { ...minimum, ...minimumTypes(minimum) };
  const manifest = readJson(manifestPath);
  const unlisted = Object.keys(minimum).filter(function isUnlisted(name) {
    return !DEPENDENCY_FIELDS.some((field) => manifest[field]?.[name]);
  });
  if (unlisted.length > 0) {
    fail(
      `${manifestPath} does not depend on the peers ${unlisted.join(', ')}: nothing would pin them.`,
    );
  }
  for (const field of DEPENDENCY_FIELDS) {
    for (const [name, version] of Object.entries(wanted)) {
      if (manifest[field]?.[name]) manifest[field][name] = version;
    }
  }
  writeJson(manifestPath, manifest);
}

// Every `name@version` installed under a workspace: pnpm keeps each one in a
// directory of its own in node_modules/.pnpm, named after it and the peers it
// was resolved with (`@base-ui+react@1.6.0_react@19.0.0…`). Only what was
// installed is there, unlike the lockfile, which also keeps the importers an
// install filtered out.
function installedVersions(workspacePath) {
  const store = `${workspacePath}/node_modules/.pnpm`;
  if (!fs.existsSync(store)) fail(`${workspacePath} has no node_modules/.pnpm: install it first.`);
  const versions = new Map();
  for (const entry of fs.readdirSync(store)) {
    const parsed = /^(@?[^@]+)@([^_]+)/.exec(entry);
    if (parsed === null) continue;
    const name = parsed[1].replace('+', '/');
    if (!versions.has(name)) versions.set(name, new Set());
    versions.get(name).add(parsed[2]);
  }
  return versions;
}

function checkInstalled(libraryManifestPath, workspacePath) {
  const minimum = minimumPeers(libraryManifestPath);
  const installed = installedVersions(workspacePath);
  const wrong = [];
  for (const [name, version] of Object.entries(minimum)) {
    const versions = [...(installed.get(name) ?? [])];
    if (versions.length !== 1 || versions[0] !== version) {
      wrong.push(`${name}: wanted only ${version}, installed ${versions.join(', ') || 'none'}`);
    }
  }
  for (const [name, range] of Object.entries(minimumTypes(minimum))) {
    const versions = [...(installed.get(name) ?? [])];
    if (versions.length === 0 || !versions.every((version) => semver.satisfies(version, range))) {
      wrong.push(`${name}: wanted only ${range}, installed ${versions.join(', ') || 'none'}`);
    }
  }
  if (wrong.length > 0) {
    fail(
      `the install did not resolve every peer to its lowest declared version:\n${wrong.join('\n')}`,
    );
  }
  console.log(
    `peers at their lowest declared versions: ${Object.entries(minimum)
      .map(([name, version]) => `${name}@${version}`)
      .join(', ')}`,
  );
}

const [command, ...args] = process.argv.slice(2);
switch (command) {
  case 'versions':
    printVersions(...args);
    break;
  case 'apply':
    dependOnMinimum(...args);
    break;
  case 'check':
    checkInstalled(...args);
    break;
  default:
    fail(`unknown step '${command}': versions, apply or check.`);
}
