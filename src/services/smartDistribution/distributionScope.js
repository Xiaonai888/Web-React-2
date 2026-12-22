let temporary = '';
export function getDistributionScope() {
  if (!temporary) temporary = `visitor-${globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
  try {
    const key = 'shadow_anonymous_visitor_id';
    const existing = localStorage.getItem(key);
    if (existing) return existing;
    localStorage.setItem(key, temporary);
  } catch {}
  return temporary;
}
