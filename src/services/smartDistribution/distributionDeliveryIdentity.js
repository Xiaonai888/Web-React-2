import { getDistributionScope } from './distributionScope.js';

// JWT claims are used only to partition local storage. The server verifies the signature.
export function deliveryIdentity() {
  try {
    const token = sessionStorage.getItem('shadow_reader_token') || localStorage.getItem('shadow_reader_token');
    const visitor = getDistributionScope();
    if (!token) return {scope:`delivery:visitor:${visitor}`,headers:{'x-shadow-visitor-id':visitor}};
    const part = token.split('.')[1];
    if (!part) return null;
    const claims = JSON.parse(atob(part.replace(/-/g,'+').replace(/_/g,'/')));
    const id = String(claims.user_id || '');
    if (claims.type !== 'reader' || !/^[A-Za-z0-9._:-]{1,160}$/.test(id) || !Number.isFinite(claims.exp) || claims.exp*1000 <= Date.now()) return null;
    return {scope:`delivery:user:${id}`,headers:{Authorization:`Bearer ${token}`,'x-shadow-visitor-id':visitor}};
  } catch { return null; }
}
