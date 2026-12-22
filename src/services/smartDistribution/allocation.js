import { selectStories } from './ranking.js';
import { storyId } from './config.js';
// One allocation cycle across sections. Caller supplies existing eligibility filters.
export function allocateSections({ pool, sections, profile, seen, states, audience, now = Date.now() }) {
 const reserved = new Set(), result = Object.create(null);
 for (const section of sections || []) {
  if (!section?.key || typeof section.eligible !== 'function') continue;
  const candidates = pool.filter(section.eligible);
  result[section.key] = selectStories({ pool: candidates, profile, seen, states, audience, reserved, limit: section.limit, now });
 }
 return result;
}
export function excludeUnavailable(rows, unavailableIds) {
 const blocked = new Set(Array.from(unavailableIds || [], String));
 return rows.filter(row => !blocked.has(storyId(row)));
}
