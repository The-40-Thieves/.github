// Checks the org's release rule (CONTRIBUTING.md, "Releases") on every public repository:
// once a repository has released, the version on its default branch has a `vX.Y.Z` tag, and its newest tag has a GitHub Release.
// A repository that has never released is listed, not failed: 0.1.0 in a manifest is only a starting point.
// Run: GITHUB_TOKEN=... node scripts/release-check.mjs [org]
import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const STABLE = /^v(\d+)\.(\d+)\.(\d+)$/;

/** The version a repository's root manifests declare, or null. `files` maps a file name to its text. */
export function declaredVersion(files) {
  const npm = files['package.json'] ? JSON.parse(files['package.json']) : {};
  if (npm.version && !npm.private) return npm.version;
  for (const [name, sections] of [
    ['Cargo.toml', ['workspace.package', 'package']],
    ['pyproject.toml', ['project']],
  ]) {
    for (const section of sections) {
      const version = tomlVersion(files[name] ?? '', section);
      if (version) return version;
    }
  }
  // A private package.json beside a Cargo.toml or pyproject.toml is often only for tooling, so it comes last.
  return npm.version ?? null;
}

function tomlVersion(text, section) {
  let inside = false;
  for (const line of text.split(/\r?\n/)) {
    const header = line.match(/^\s*\[([^\[\]]+)\]\s*(#.*)?$/);
    if (header) inside = header[1].trim() === section;
    else if (/^\s*\[\[/.test(line)) inside = false;
    else if (inside) {
      const version = line.match(/^\s*version\s*=\s*["']([^"']+)["']/);
      if (version) return version[1];
    }
  }
  return null;
}

/** The newest `vX.Y.Z` tag, or null. Pre-releases and tags of other shapes do not count. */
export function newestTag(tags) {
  const order = (tag) => tag.match(STABLE).slice(1).map(Number);
  return (
    tags
      .filter((tag) => STABLE.test(tag))
      .sort((a, b) => {
        const [x, y] = [order(a), order(b)];
        return y[0] - x[0] || y[1] - x[1] || y[2] - x[2];
      })[0] ?? null
  );
}

/** What is wrong with one repository. `released` says whether the newest tag has a published Release. */
export function problems({ version, tags, released }) {
  const newest = newestTag(tags);
  if (!newest) return [];
  const found = [];
  // A version this script cannot read must not pass as a correct one.
  if (!version) found.push(`no version found in the root manifests (newest tag: ${newest})`);
  // A pre-release such as 2.1.0-dev marks work in progress, so it needs no tag.
  if (version && STABLE.test(`v${version}`) && !tags.includes(`v${version}`)) {
    found.push(`the manifest says ${version}, but there is no tag v${version} (newest: ${newest})`);
  }
  if (!released) found.push(`tag ${newest} has no GitHub Release`);
  return found;
}

async function github(path, { raw = false, missing } = {}) {
  const response = await fetch(`https://api.github.com/${path}`, {
    headers: {
      accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
      ...(process.env.GITHUB_TOKEN && { authorization: `Bearer ${process.env.GITHUB_TOKEN}` }),
    },
  });
  if (response.status === 404 && missing !== undefined) return missing;
  // Any other failure must stop the run: an unread repository is not a passing one.
  if (!response.ok) throw new Error(`GET ${path}: HTTP ${response.status}`);
  return raw ? response.text() : response.json();
}

async function pages(path) {
  const all = [];
  for (let page = 1; ; page++) {
    const batch = await github(`${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`);
    all.push(...batch);
    if (batch.length < 100) return all;
  }
}

async function look(repo) {
  const files = {};
  for (const name of ['package.json', 'Cargo.toml', 'pyproject.toml']) {
    files[name] = await github(`repos/${repo}/contents/${name}`, { raw: true, missing: '' });
  }
  const tags = (await pages(`repos/${repo}/tags`)).map((tag) => tag.name);
  const newest = newestTag(tags);
  const release = newest && (await github(`repos/${repo}/releases/tags/${newest}`, { missing: null }));
  return { version: declaredVersion(files), tags, released: Boolean(release && !release.draft) };
}

async function main(org) {
  const repos = (await pages(`orgs/${org}/repos?type=public`)).filter((r) => !r.archived && !r.fork);
  if (!repos.length) throw new Error(`no public repositories found in ${org}`);
  const rows = [];
  let failed = 0;
  for (const { full_name, name } of repos.sort((a, b) => a.name.localeCompare(b.name))) {
    const state = await look(full_name);
    const found = problems(state);
    failed += found.length > 0;
    const newest = newestTag(state.tags);
    rows.push(`| ${name} | ${state.version ?? '-'} | ${newest ?? '-'} | ${found.join('; ') || (newest ? 'ok' : 'never released')} |`);
  }
  const report = ['| Repository | Manifest | Newest tag | Result |', '|---|---|---|---|', ...rows].join('\n');
  console.log(report);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${report}\n`);
  if (failed) {
    console.error(`${failed} repositories break the release rule`);
    process.exitCode = 1;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main(process.argv[2] ?? 'The-40-Thieves');
