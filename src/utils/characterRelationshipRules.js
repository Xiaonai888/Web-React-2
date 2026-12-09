// Shared Web policy. Server/SQL remain authoritative for quota, price and ownership.
export const CR_ROOT = '/author/page/character-registration'
export const CR_PATH = `${CR_ROOT}/relationships`
export const CR_POLICY = Object.freeze({ freeStructures: 100, freeMembers: 100, structurePrice: 10, memberPrice: 1, structuresPerPage: 10, membersPerPage: 20, searchPerPage: 10, mapsPerPage: 5, initialNodes: 30, branchNodes: 20, visibleNodes: 120, maxStructures: 10000, maxMembers: 10000, nameLength: 200, labelLength: 100, customLabels: 100 })
export const crId = value => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
export function crIdPath(value) {
  if (!crId(value)) throw new Error('Invalid relationship ID.')
  return encodeURIComponent(value.toLowerCase())
}
export const crEditorPath = id => `${CR_PATH}/${id == null ? 'new' : crIdPath(id)}`
export const crLabelsPath = `${CR_PATH}/labels`
export const crReaderPath = id => `/event/character-relationships/${crIdPath(id)}`
export const crLength = value => Array.from(String(value ?? '')).length
export const crTrimTo = (value, limit) => Array.from(String(value ?? '')).slice(0, limit).join('')
export function crRequestId() {
  if (!globalThis.crypto?.randomUUID) throw new Error('A secure browser is required.')
  return globalThis.crypto.randomUUID()
}
export function crQuotaValid(q) {
  return Number.isSafeInteger(q?.used) && Number.isSafeInteger(q?.limit) && q.used >= 0 && q.limit >= 100 && q.limit <= 10000 && q.used <= q.limit
}
export function crStructureValid(s) {
  return crId(s?.id) && typeof s.name === 'string' && crLength(s.name) <= 200 && ['private','public'].includes(s.visibility) && Number.isSafeInteger(s.revision) && s.revision >= 0 && crQuotaValid({used:s.member_count,limit:s.member_limit})
}
const en = { characters:'Characters', relationships:'Relationships', slots:'Structure Slots', available:'Available', purchased:'Purchased slots', add:'Add Structure', addHint:'Create a relationship map.', extra:'Extra slot', members:'members', private:'Private', public:'Public', empty:'No structures yet.', loading:'Loading…', retry:'Retry', back:'Back', next:'Next', previous:'Previous', labels:'My Relationships', edit:'Edit', delete:'Delete', deleteConfirm:'Delete this structure? Characters will not be deleted.', buy:'Confirm slot purchase', cancel:'Cancel', balance:'Reader Wallet', cost:'Price', confirm:'Confirm purchase', retryPurchase:'Retry same purchase', pending:'A purchase is unconfirmed. Retry the same request before adding another.', disabled:'Slot purchases are not available yet.', lowBalance:'Not enough diamonds.', noStorage:'Unable to safely store a purchase request. Check browser storage.', limit:'Maximum slots reached.', failed:'Request failed. Please try again.', refresh:'Refresh', free:'Free', memberSlot:'Extra member slot', structureSlot:'Extra structure slot' }
const km = { characters:'តួអង្គ', relationships:'ទំនាក់ទំនង', slots:'ចំនួនរចនាសម្ព័ន្ធ', available:'នៅសល់', purchased:'កន្លែងដែលបានទិញ', add:'បន្ថែមរចនាសម្ព័ន្ធ', addHint:'បង្កើតក្រាបទំនាក់ទំនងតួអង្គ។', extra:'កន្លែងបន្ថែម', members:'សមាជិក', private:'ឯកជន', public:'សាធារណៈ', empty:'មិនទាន់មានរចនាសម្ព័ន្ធ។', loading:'កំពុងផ្ទុក…', retry:'សាកម្តងទៀត', back:'ត្រឡប់', next:'បន្ទាប់', previous:'មុន', labels:'ទំនាក់ទំនងរបស់ខ្ញុំ', edit:'កែ', delete:'លុប', deleteConfirm:'លុបរចនាសម្ព័ន្ធនេះ? តួអង្គដើមមិនត្រូវបានលុបទេ។', buy:'បញ្ជាក់ការទិញកន្លែង', cancel:'បោះបង់', balance:'កាបូបអ្នកអាន', cost:'តម្លៃ', confirm:'បញ្ជាក់ការទិញ', retryPurchase:'សាកសំណើទិញដដែល', pending:'ការទិញមិនទាន់បានបញ្ជាក់។ សូមសាកសំណើដដែលមុនបន្ថែមថ្មី។', disabled:'មិនទាន់អាចទិញកន្លែងបន្ថែមបានទេ។', lowBalance:'ពេជ្រមិនគ្រប់គ្រាន់។', noStorage:'មិនអាចរក្សាទុកសំណើទិញដោយសុវត្ថិភាព។ សូមពិនិត្យ Storage។', limit:'ដល់ចំនួនអតិបរមាហើយ។', failed:'សំណើបរាជ័យ។ សូមសាកម្តងទៀត។', refresh:'ផ្ទុកឡើងវិញ', free:'ឥតគិតថ្លៃ', memberSlot:'កន្លែងសមាជិកបន្ថែម', structureSlot:'កន្លែងរចនាសម្ព័ន្ធបន្ថែម' }
export function crText(language) {
  const id = String(language || '').toLowerCase().split(/[-_]/)[0]
  const dictionary = ['km','kh'].includes(id) ? km : en
  return key => dictionary[key] || en[key] || key
}
