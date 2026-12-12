'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const test = require('node:test');

const rootDir = path.resolve(__dirname, '..');
const buildScript = path.join(rootDir, 'scripts', 'build-sdk.js');

function hashTree(directory) {
  const hashes = new Map();
  const visit = (current, relative = '') => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const childRelative = path.join(relative, entry.name);
      const child = path.join(current, entry.name);
      if (entry.isDirectory()) {
        visit(child, childRelative);
      } else {
        hashes.set(childRelative, crypto.createHash('sha256').update(fs.readFileSync(child)).digest('hex'));
      }
    }
  };
  visit(directory);
  return hashes;
}

function buildIsolated(directory, seed) {
  const result = spawnSync(process.execPath, [
    buildScript,
    `--seed=${seed}`,
    `--out-dir=${directory}`
  ], {
    cwd: rootDir,
    encoding: 'utf8',
    timeout: 600_000,
    maxBuffer: 16 * 1024 * 1024,
    env: {
      ...process.env,
      NODE_ENV: 'test',
      SDK_BUILD_MODE: 'all',
      ASTERLYTH_BUILD_SEED: seed
    }
  });
  assert.equal(result.error, undefined, result.error?.message);
  assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
  return result.stdout;
}

test('SDK build output is reproducible from a seed and varies across seeds', { timeout: 1_800_000 }, () => {
  const temporaryRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'asterlyth-sdk-repro-'));
  const firstDir = path.join(temporaryRoot, 'first');
  const secondDir = path.join(temporaryRoot, 'second');
  const differentDir = path.join(temporaryRoot, 'different');
  const seed = 'repro-seed-alpha-v1';
  try {
    buildIsolated(firstDir, seed);
    buildIsolated(secondDir, seed);

    const first = hashTree(firstDir);
    const second = hashTree(secondDir);
    const differentFiles = Array.from(first.keys()).filter(file => first.get(file) !== second.get(file));
    assert.deepEqual(
      Array.from(first.entries()).sort(([left], [right]) => left.localeCompare(right)),
      Array.from(second.entries()).sort(([left], [right]) => left.localeCompare(right)),
      `same-seed bundles differed in ${differentFiles.join(', ')}`
    );
    buildIsolated(differentDir, 'repro-seed-beta-v1');
    const different = hashTree(differentDir);
    assert.deepEqual(Array.from(first.keys()).sort(), Array.from(different.keys()).sort());

    const poolManifest = JSON.parse(fs.readFileSync(path.join(firstDir, 'pool', 'pool-manifest.json'), 'utf8'));
    assert.equal(poolManifest.slots.length, 12);
    assert.equal(poolManifest.decoyPoolSize, 3);
    assert.equal(Array.from(first.keys()).filter(file => /^pool[\\/]asterlyth-\d+\.js$/.test(file)).length, 12);
    assert.equal(Array.from(first.keys()).filter(file => /^pool[\\/]asterlyth-decoy-\d+\.js$/.test(file)).length, 3);
    const changedFileCount = Array.from(first, ([file, hash]) => hash !== different.get(file))
      .filter(Boolean).length;
    assert.ok(changedFileCount >= 15, `only ${changedFileCount} generated files changed for a different seed`);
    for (const directory of [firstDir, secondDir, differentDir]) {
      for (const file of Array.from(hashTree(directory).keys())) {
        const output = fs.readFileSync(path.join(directory, file), 'utf8');
        assert.equal(output.includes(seed), false);
        assert.equal(output.includes('repro-seed-beta-v1'), false);
      }
    }
  } finally {
    fs.rmSync(temporaryRoot, { recursive: true, force: true });
  }
});
