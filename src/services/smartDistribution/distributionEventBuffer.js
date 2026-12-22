// Local-only bounded telemetry. No timers, network calls or view increments.
const MAX = 200;
const TTL = 86400000;
const allowed = new Set(['impression', 'click', 'qualified_read']);
const key = scope => `shadow:distribution:events:v1:${encodeURIComponent(scope)}`;
export function readDistributionEvents(scope, now = Date.now()) {
  if (!scope) return [];
  try {
    const rows = JSON.parse(localStorage.getItem(key(scope)) || '[]');
    return Array.isArray(rows) ? rows.filter(r => r && allowed.has(r.action) && r.at <= now && now-r.at < TTL).slice(-MAX) : [];
  } catch { return []; }
}
export function recordDistributionEvent(scope, {storyId, action, section, cycleId} = {}, now = Date.now()) {
  if (!scope || !storyId || !section || !cycleId || !allowed.has(action)) return false;
  const id = JSON.stringify([String(storyId), action, String(section), String(cycleId)]);
  const rows = readDistributionEvents(scope, now);
  if (rows.some(r => r.id === id)) return false;
  rows.push({id, storyId:String(storyId), action, section:String(section), at:now});
  try { localStorage.setItem(key(scope), JSON.stringify(rows.slice(-MAX))); return true; } catch { return false; }
}
