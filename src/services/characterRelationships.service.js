import { API_BASE_URL, getAuthToken } from '../config/api'
import { isActiveReaderSession } from '../utils/readerActiveAccount'
import { CR_POLICY, crId, crIdPath, crQuotaValid, crStructureValid } from '../utils/characterRelationshipRules'
import { invalidateRegistrationCache } from './characterRegistrationCache.mjs'

const ROOT = { owner: '/api/author-character-relationships', reader: '/api/reader-character-relationships' }
const fail = (message, status, code) => Object.assign(new Error(message), { status, code })
const invalid = () => fail('Invalid relationship response.', 503, 'CR_INVALID_RESPONSE')
async function request(mode, path, { method = 'GET', body, signal, token = getAuthToken() } = {}) {
  if (!isActiveReaderSession(token)) throw fail('Account changed. Please sign in again.', 401, 'CR_LOGIN_REQUIRED')
  const response = await fetch(`${API_BASE_URL}${ROOT[mode]}${path}`, { method, signal, cache:'no-store', headers:{ Authorization:`Bearer ${token}`, ...(body === undefined ? {} : {'Content-Type':'application/json'}) }, ...(body === undefined ? {} : {body:JSON.stringify(body)}) })
  if (!isActiveReaderSession(token)) throw fail('Account changed. Please sign in again.', 401, 'CR_LOGIN_REQUIRED')
  const data = await response.json().catch(() => null)
  if (!isActiveReaderSession(token)) throw fail('Account changed. Please sign in again.', 401, 'CR_LOGIN_REQUIRED')
  if (!response.ok || data?.ok !== true) throw fail(data?.message || 'Relationship request failed.', response.status, data?.code)
  return data
}
const owner = (path, options) => request('owner', path, options)
const reader = (path, options) => request('reader', path, options)
const structure = id => `/structures/${crIdPath(id)}`
const member = (id, character) => `${structure(id)}/members/${crIdPath(character)}`
const connection = (id, edge) => `${structure(id)}/connections/${crIdPath(edge)}`
const qs = value => `?${new URLSearchParams(Object.entries(value).filter(([,v])=>v != null)).toString()}`
const mutate = async (path, method, body, options) => {
  const result=await owner(path, {...options,method,body})
  const token=options?.token || getAuthToken()
  if(path.startsWith('/structures')) invalidateRegistrationCache(token,['structures','covers','drafts','draft-details'])
  if(path==='/purchase') invalidateRegistrationCache(token,['structures','characters'])
  return result
}
function items(result, limit) {
  if (!Array.isArray(result.items) || result.items.length > limit) throw invalid()
  return result
}
export async function fetchStructures({page=1,...options}={}) {
  const data = items(await owner(`/structures${qs({page})}`,options),10)
  if (!crQuotaValid(data.quota) || typeof data.has_more !== 'boolean' || data.items.some(s=>!crStructureValid(s))) throw invalid()
  return data
}
export async function fetchStructure(id,options) {
  const result = await owner(structure(id),options)
  if (!crStructureValid(result.structure) || result.structure.id.toLowerCase() !== id.toLowerCase()) throw invalid()
  return result
}
export async function createStructure(body,options) {
  const result = await mutate('/structures','POST',body,options)
  if (!crId(result.id) || !Number.isSafeInteger(result.revision)) throw invalid()
  return result
}
export const updateStructure = (id,body,options) => mutate(structure(id),'PUT',body,options)
export const deleteStructure = (id,body,options) => mutate(structure(id),'DELETE',body,options)
export async function searchStructureCharacters({search,structure_id,page=1,...options}) {
  if (!String(search ?? '').trim()) return {ok:true,items:[],has_more:false}
  return items(await owner(`/characters/search${qs({search:search.trim(),structure_id,page})}`,options),10)
}
export const fetchMembers = async (id,{page=1,...options}={}) => items(await owner(`${structure(id)}/members${qs({page})}`,options),20)
export const addMember = (id,body,options) => mutate(`${structure(id)}/members`,'POST',body,options)
export const editMember = (id,character,body,options) => mutate(member(id,character),'PUT',body,options)
export const removeMember = (id,character,body,options) => mutate(member(id,character),'DELETE',body,options)
export const moveMember = (id,character,body,options) => mutate(`${member(id,character)}/move`,'POST',body,options)
export const fetchConnections = async (id,character,options) => items(await owner(`${member(id,character)}/connections`,options),100)
export const addConnection = (id,body,options) => mutate(`${structure(id)}/connections`,'POST',body,options)
export const editConnection = (id,edge,body,options) => mutate(connection(id,edge),'PUT',body,options)
export const removeConnection = (id,edge,body,options) => mutate(connection(id,edge),'DELETE',body,options)
async function graph(mode,id,body={},options={}) {
  if (body.known_ids != null && (!Array.isArray(body.known_ids) || body.known_ids.length > CR_POLICY.visibleNodes || body.known_ids.some(x=>!crId(x)))) throw new Error('Too many visible members.')
  const result = items(await request(mode,`${structure(id)}/graph`,{...options,method:'POST',body}),body.search?.trim()?10:body.anchor_id||(body.page||1)!==1?20:30)
  if (!Array.isArray(result.connections) || result.connections.length>3000 || !Array.isArray(result.retained_ids) || result.retained_ids.length>120) throw invalid()
  return result
}
export const fetchOwnerGraph = (id,body,options) => graph('owner',id,body,options)
export const fetchReaderGraph = (id,body,options) => graph('reader',id,body,options)
export const fetchReaderMaps = async (character,{page=1,...options}={}) => items(await reader(`/characters/${crIdPath(character)}/maps${qs({page})}`,options),5)
export const fetchLabels = async ({search='',page=1,...options}={}) => items(await owner(`/labels${qs({search,page})}`,options),10)
export const addLabel = (body,options) => mutate('/labels','POST',body,options)
export const editLabel = (id,body,options) => mutate(`/labels/${crIdPath(id)}`,'PUT',body,options)
export const removeLabel = (id,options) => mutate(`/labels/${crIdPath(id)}`,'DELETE',undefined,options)
export async function fetchSlotPurchaseInfo(options) {
  const result = await owner('/purchase-info',options)
  if (!Number.isSafeInteger(result.diamond_balance) || result.diamond_balance<0 || typeof result.purchase_enabled !== 'boolean' || result.structure_price!==10 || result.member_price!==1) throw invalid()
  return result
}
export async function purchaseRelationshipSlot(body,options) {
  const price = body.kind==='structure'?10:body.kind==='member'?1:null
  if (!price || body.expected_price!==price || !crId(body.request_id) || (body.kind==='member'?!crId(body.structure_id):body.structure_id!=null)) throw new Error('Invalid slot purchase.')
  const result = await mutate('/purchase','POST',body,options)
  if (!crId(result.purchase_id) || result.kind!==body.kind || result.structure_id!==(body.structure_id??null) || result.price!==price || !Number.isSafeInteger(result.purchased_slots_after) || result.purchased_slots_after<1 || result.purchased_slots_after>9900 || !Number.isSafeInteger(result.balance_after) || result.balance_after<0 || typeof result.replayed!=='boolean') throw fail('Purchase not confirmed. Retry the same request.',503,'CR_PURCHASE_UNCONFIRMED')
  return result
}
