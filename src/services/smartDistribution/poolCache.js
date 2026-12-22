import { CONFIG, DAY, storyId } from './config.js';
// Shared in-memory snapshot. Loader must return eligible lightweight story records.
const entries = new Map();
const MAX_SCOPES = 8;
export function normalizePool(rows) {
 const unique = new Map();
 for (const row of Array.isArray(rows) ? rows : []) {
  const id = storyId(row); if (!id || unique.has(id)) continue;
  unique.set(id, row); if (unique.size >= CONFIG.poolLimit) break;
 }
 return [...unique.values()];
}
export async function getSharedPool(scope, loader, { now = Date.now(), force = false } = {}) {
 if (!scope || typeof loader !== 'function') throw new Error('POOL_SCOPE_OR_LOADER_REQUIRED');
 let entry = entries.get(scope);
 if (entry?.pending) return entry.pending;
 if (!force && entry?.rows && now - entry.at < 7 * DAY) return entry.rows;
 if (!entry) {
  if (entries.size >= MAX_SCOPES) { const key = [...entries.keys()].find(k => !entries.get(k).pending); if (key === undefined) throw new Error('POOL_BUSY'); entries.delete(key); }
  entry = {}; entries.set(scope, entry);
 }
 const current = entry;
 current.pending = Promise.resolve().then(loader).then(rows => {
  if (!Array.isArray(rows)) throw new Error('POOL_INVALID_RESPONSE');
  current.rows = normalizePool(rows); current.at = Date.now(); return current.rows;
 }).finally(() => { current.pending = null; });
 return current.pending;
}
export function invalidatePool(scope) { entries.delete(scope); }
