// Build-time only. Never import the compiled dictionary into the UI bundle.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

export function readBundledKhmerVersion(file) {
  let data;
  try {
    data = JSON.parse(readFileSync(file, 'utf8'));
  } catch (cause) {
    throw new Error('Cannot read bundled Khmer dictionary. Run npm run dictionary:prepare -- --install-sources before building.', { cause });
  }
  if (!data || data.schema !== 1 || data.compilerVersion !== 2 ||
      !Array.isArray(data.chuon) || !Array.isArray(data.spelling) ||
      typeof data.version !== 'string' || !/^[a-f0-9]{24}$/u.test(data.version)) {
    throw new Error('Invalid compiled Khmer dictionary version. Recompile and verify dictionary assets.');
  }
  const { version, ...payload } = data;
  const expected = createHash('sha256').update(JSON.stringify(payload)).digest('hex').slice(0, 24);
  if (version !== expected) throw new Error('Khmer dictionary payload/version mismatch. Recompile and verify dictionary assets.');
  return version;
}
