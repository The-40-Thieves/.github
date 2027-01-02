import assert from 'node:assert/strict';
import { test } from 'node:test';
import { declaredVersion, newestTag, problems, survey } from './release-check.mjs';

test('reads the version from each kind of manifest', () => {
  assert.equal(declaredVersion({ 'package.json': '{"version":"2.0.1"}' }), '2.0.1');
  assert.equal(declaredVersion({ 'Cargo.toml': '[workspace.package]\nversion = "0.1.1" # x\n' }), '0.1.1');
  assert.equal(declaredVersion({ 'pyproject.toml': "[project]\nname = 'x'\nversion = '0.13.0'\n" }), '0.13.0');
  assert.equal(declaredVersion({ 'package.json': '{"private":true}', 'Cargo.toml': '[package]\nversion = "1.2.3"' }), '1.2.3');
});

test('does not take a dependency version or another table for the version', () => {
  assert.equal(declaredVersion({ 'Cargo.toml': '[dependencies.serde]\nversion = "1.0"\n[[bin]]\nversion = "9"' }), null);
  assert.equal(declaredVersion({ 'pyproject.toml': '[tool.x]\nversion = "3.0.0"' }), null);
  assert.equal(declaredVersion({}), null);
});

test('orders tags as versions, not as text', () => {
  assert.equal(newestTag(['v0.9.0', 'v0.13.0', 'v0.2.0']), 'v0.13.0');
  assert.equal(newestTag(['v1.0.0', 'v2.0.0-rc.1', 'packages-v3.0.0', 'nightly']), 'v1.0.0');
  assert.equal(newestTag([]), null);
});

test('a tagged version with a Release passes', () => {
  assert.deepEqual(problems({ version: '1.1.0', tags: ['v1.1.0', 'v1.0.0'], released: true }), []);
});

test('a version that was bumped but never tagged fails', () => {
  const found = problems({ version: '1.2.0', tags: ['v1.1.0'], released: true });
  assert.equal(found.length, 1);
  assert.match(found[0], /no tag v1\.2\.0/);
});

test('a tag without a Release fails', () => {
  assert.match(problems({ version: '1.1.0', tags: ['v1.1.0'], released: false })[0], /no GitHub Release/);
});

test('work in progress and repositories that never released pass', () => {
  assert.deepEqual(problems({ version: '1.2.0-dev', tags: ['v1.1.0'], released: true }), []);
  assert.deepEqual(problems({ version: '0.1.0', tags: [], released: false }), []);
});

test('a private package.json gives way to the manifest of the product', () => {
  const tooling = '{"private":true,"version":"0.0.1"}';
  assert.equal(declaredVersion({ 'package.json': tooling, 'Cargo.toml': '[package]\nversion = "1.2.3"' }), '1.2.3');
  assert.equal(declaredVersion({ 'package.json': tooling }), '0.0.1');
});

test('a released repository whose version cannot be read fails', () => {
  const version = declaredVersion({ 'Cargo.toml': '[workspace]\npackage.version = "1.2.0"' });
  assert.match(problems({ version, tags: ['v1.0.0'], released: true })[0], /no version found/);
});

test('a repository that cannot be read fails alone, and the others are still reported', async () => {
  const good = { version: '1.0.0', tags: ['v1.0.0'], released: true };
  const { rows, failed } = await survey(['a', 'broken', 'c'], async (name) =>
    name === 'broken' ? { ...good, version: declaredVersion({ 'package.json': '{ not json' }) } : good,
  );
  assert.equal(failed, 1);
  assert.match(rows[0], /\| ok \|$/);
  assert.match(rows[1], /could not be read/);
  assert.match(rows[2], /\| ok \|$/);
});

test('a malformed version fails, and a Python pre-release does not', () => {
  for (const version of ['1.2', 'v1.2.0', '1.2.0.1', 'next']) {
    assert.match(problems({ version, tags: ['v1.0.0'], released: true })[0], /is not X\.Y\.Z/);
  }
  for (const version of ['1.2.0rc1', '1.2.0.dev1', '1.2.0rc1.dev1', '1.2.0-rc.1', '1.2.0-rc.1+build.5']) {
    assert.deepEqual(problems({ version, tags: ['v1.0.0'], released: true }), []);
  }
});
