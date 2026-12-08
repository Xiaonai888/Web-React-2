import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { readBundledKhmerVersion } from './readDictionaryVersion.mjs';

const payload = { schema: 1, compilerVersion: 2, chuon: ['កាក់ៗ'], spelling: [['ទៅ', 10]], frequency: {}, tagger: {}, variants: [] };
const version = createHash('sha256').update(JSON.stringify(payload)).digest('hex').slice(0, 24);
async function fixture(work) {
  const dir = await mkdtemp(join(tmpdir(), 'shadow-version-'));
  try { await work(join(dir, 'khmer-data.json')); }
  finally { await rm(dir, { recursive: true, force: true }); }
}
test('reads only the validated version from the compiled payload', () => fixture(async file => {
  await writeFile(file, JSON.stringify({ ...payload, version }));
  assert.equal(readBundledKhmerVersion(file), version);
}));
test('rejects missing or malformed compiled data with an actionable message', () => fixture(async file => {
  assert.throws(() => readBundledKhmerVersion(file), /dictionary:prepare/);
  await writeFile(file, '{');
  assert.throws(() => readBundledKhmerVersion(file), /dictionary:prepare/);
}));
test('rejects stale compiler schema and missing or malformed version', () => fixture(async file => {
  for (const value of [{ ...payload, compilerVersion: 1, version }, { ...payload }, { ...payload, version: 'bad' }, null]) {
    await writeFile(file, JSON.stringify(value));
    assert.throws(() => readBundledKhmerVersion(file), /Invalid compiled/);
  }
}));
test('rejects a changed word payload with a stale cache version', () => fixture(async file => {
  await writeFile(file, JSON.stringify({ ...payload, chuon: ['ទៅ'], version }));
  assert.throws(() => readBundledKhmerVersion(file), /payload\/version mismatch/);
}));
