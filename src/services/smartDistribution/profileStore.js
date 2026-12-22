import { decayInterest, recordInterest } from './readerMemory.js';
const key = scope => `shadow:distribution:profile:v1:${encodeURIComponent(String(scope))}`;
export function readProfile(scope, now = Date.now()) {
 if (!scope) return {};
 try { return decayInterest(JSON.parse(localStorage.getItem(key(scope)) || '{}') || {}, now); } catch { return {}; }
}
// Only invoke after the existing tracking system accepts a unique qualified read.
export function saveQualifiedInterest(scope, story, now = Date.now()) {
 if (!scope) return {};
 const profile = recordInterest(readProfile(scope, now), story, now);
 try { localStorage.setItem(key(scope), JSON.stringify(profile)); } catch { /* storage unavailable */ }
 return profile;
}
export function clearProfile(scope) { if (scope) try { localStorage.removeItem(key(scope)); } catch {} }
