const API_BASE_URL = import.meta.env.VITE_API_URL || ((typeof window !== 'undefined' && ['localhost', '127.0.0.1'].includes(window.location.hostname)) ? 'http://localhost:5000' : 'https://shadow-backend-kucw.onrender.com')
const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i
const TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
const pendingProofs = new WeakMap()

function sessionToken() {
  return sessionStorage.getItem('shadow_reader_token') || localStorage.getItem('shadow_reader_token') || ''
}
function checkSession(token,signal) {
  if (signal?.aborted) throw signal.reason || new Error('Upload canceled')
  if (sessionToken() !== token) throw new Error('Your account changed. Please try again.')
}
async function safeResponse(response) {
  const data = await response.json().catch(() => ({}))
  if (!response.ok || data.ok !== true) throw Object.assign(new Error(data.message || 'Shipping request failed'),{status:response.status})
  return data
}

export async function uploadBookOrderPrivateProof(file, order, { signal } = {}) {
  const token = sessionToken()
  const holdId = String(order?.holdId || '').trim()
  if (!token) throw new Error('Please sign in')
  if (!UUID.test(holdId)) throw new Error('Invalid book hold')
  if (!file || !TYPES.has(file.type) || file.size < 16 || file.size > 5 * 1024 * 1024) {
    throw new Error('Select a valid JPEG, PNG or WebP proof image up to 5 MB')
  }
  const endpoint = `${API_BASE_URL.replace(/\/+$/, '')}/api/author-store/book-holds/${encodeURIComponent(holdId)}/proof-upload`
  const activeSignal = signal ? AbortSignal.any([signal,AbortSignal.timeout(120000)]) : AbortSignal.timeout(120000)
  async function post(action,body) {
    checkSession(token,activeSignal)
    return safeResponse(await fetch(`${endpoint}/${action}`,{
      method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify(body),signal:activeSignal,
    }))
  }
  checkSession(token,activeSignal)
  let pending = pendingProofs.get(file)
  if (!pending || pending.holdId!==holdId || pending.token!==token || Date.now()-pending.started>12*60*1000) {
    pendingProofs.delete(file)
    const init = await post('init',{mime_type:file.type,file_size:file.size})
    let url
    try { url = new URL(init.upload_url) } catch { throw new Error('Invalid Cloudflare upload destination') }
    if (url.protocol!=='https:' || url.username || url.password || !url.hostname.endsWith('.r2.cloudflarestorage.com') || typeof init.upload_token!=='string' || !init.upload_token) throw new Error('Invalid private Cloudflare upload session')
    checkSession(token,activeSignal)
    const response = await fetch(init.upload_url,{method:'PUT',headers:{'Content-Type':file.type},body:file,signal:activeSignal,redirect:'error'})
    if (!response.ok) throw new Error('Cloudflare rejected shipping proof upload')
    pending = {holdId,token,uploadToken:init.upload_token,started:Date.now()}
    pendingProofs.set(file,pending)
  }
  let data
  try {
    data = await post('finalize',{upload_token:pending.uploadToken})
  } catch(error) {
    if ([400,403,404,415].includes(error.status)) pendingProofs.delete(file)
    throw error
  }
  checkSession(token,activeSignal)
  if (!UUID.test(String(data.proof_id || '')) || data.proof_ref!==`book-proof:${data.proof_id}`) throw new Error('Private shipping proof was not verified')
  // Retain the same upload session for a retry while the selected file remains in memory.
  return { proofId: data.proof_id, proofRef: data.proof_ref }
}

export async function finalizeBookOrderShipment(order, details, { signal } = {}) {
  const token = sessionToken()
  const holdId = String(order?.holdId || '').trim()
  const proofId = String(details?.proof_id || details?.proofId || '').trim()
  const company = String(details?.delivery_company || '').trim()
  const tracking = String(details?.tracking_number || '').trim()
  if (!token) throw new Error('Please sign in')
  if (!UUID.test(holdId) || !UUID.test(proofId)) throw new Error('Invalid book hold or proof ID')
  if (company.length < 2 || company.length > 120 || (tracking && tracking.length < 4) || tracking.length > 120) {
    throw new Error('Delivery company is required; tracking number is optional')
  }
  const response = await fetch(`${API_BASE_URL}/api/author-store/me/book-pending/${encodeURIComponent(holdId)}/mark-shipped`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ proof_id: proofId, delivery_company: company, tracking_number: tracking }),
    signal,
  })
  return safeResponse(response)
}

export async function submitBookOrderShipment({ order, delivery_company, tracking_number = '', proof_file }, options = {}) {
  const token = sessionToken()
  const uploaded = await uploadBookOrderPrivateProof(proof_file, order, options)
  checkSession(token,options.signal)
  const result = await finalizeBookOrderShipment(order, { proof_id: uploaded.proofId, delivery_company, tracking_number }, options)
  pendingProofs.delete(proof_file)
  return result
}
