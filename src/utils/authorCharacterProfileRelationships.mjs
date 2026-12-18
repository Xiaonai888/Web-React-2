// Per-character profile relationships are distinct from paid Character Structure maps.
// A single entry describes the target's role relative to the source character.
// The optional reverse_type is explicit, never inferred from gender or the forward label.
export const PROFILE_RELATIONSHIP_LIMITS = Object.freeze({ count: 1000, name: 200, type: 100, description: 1000 })
export const PROFILE_RELATIONSHIP_FIELD = 'profile_relationships'
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const profileRelationshipId = value => typeof value === 'string' && uuid.test(value)
const length = value => Array.from(value).length
const fail = code => Object.assign(new Error(code), {code})

function text(value, max, required, code) {
  if (typeof value !== 'string') throw fail(code)
  const trimmed = value.trim()
  if ((required && !trimmed) || length(trimmed) > max) throw fail(code)
  return trimmed
}

export function normalizeProfileRelationship(value, { sourceId = null } = {}) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || !profileRelationshipId(value.id)) {
    throw fail('PROFILE_RELATIONSHIP_INVALID_ID')
  }
  const target = value.target_character_id
  if (target !== null && !profileRelationshipId(target)) throw fail('PROFILE_RELATIONSHIP_INVALID_TARGET')
  if (target && sourceId && target.toLowerCase() === String(sourceId).toLowerCase()) {
    throw fail('PROFILE_RELATIONSHIP_SELF_TARGET')
  }
  const target_name = text(value.target_name, PROFILE_RELATIONSHIP_LIMITS.name, true, 'PROFILE_RELATIONSHIP_INVALID_NAME')
  const relationship_type = text(value.relationship_type, PROFILE_RELATIONSHIP_LIMITS.type, true, 'PROFILE_RELATIONSHIP_INVALID_TYPE')
  const description = text(value.description ?? '', PROFILE_RELATIONSHIP_LIMITS.description, false, 'PROFILE_RELATIONSHIP_INVALID_DESCRIPTION')
  const reverse_type = value.reverse_type == null ? null : text(value.reverse_type, PROFILE_RELATIONSHIP_LIMITS.type, true, 'PROFILE_RELATIONSHIP_INVALID_REVERSE')
  if (reverse_type && !target) throw fail('PROFILE_RELATIONSHIP_REVERSE_REQUIRES_TARGET')
  return {
    id: value.id.toLowerCase(),
    target_character_id: target ? target.toLowerCase() : null,
    target_name,
    relationship_type,
    description,
    reverse_type,
  }
}

export function normalizeProfileRelationships(value, { sourceId = null } = {}) {
  if (!Array.isArray(value) || value.length > PROFILE_RELATIONSHIP_LIMITS.count) throw fail('PROFILE_RELATIONSHIP_LIMIT')
  const ids = new Set()
  const pairs = new Set()
  return value.map(raw => {
    const item = normalizeProfileRelationship(raw, {sourceId})
    if (ids.has(item.id)) throw fail('PROFILE_RELATIONSHIP_DUPLICATE_ID')
    ids.add(item.id)
    // Different registered characters can share a name. Free-text names never auto-link.
    const targetKey = item.target_character_id ? 'id:' + item.target_character_id : 'name:' + item.target_name.normalize('NFKC').toLowerCase()
    const key = JSON.stringify([targetKey, item.relationship_type.normalize('NFKC').toLowerCase()])
    if (pairs.has(key)) throw fail('PROFILE_RELATIONSHIP_DUPLICATE')
    pairs.add(key)
    return item
  })
}

export function upsertProfileRelationship(rows, value, options) {
  const item = normalizeProfileRelationship(value, options)
  const index = rows.findIndex(row => row.id.toLowerCase() === item.id)
  const next = index < 0 ? [...rows, item] : rows.map((row, i) => i === index ? item : row)
  return normalizeProfileRelationships(next, options)
}

export function removeProfileRelationship(rows, id, options) {
  if (!profileRelationshipId(id)) throw fail('PROFILE_RELATIONSHIP_INVALID_ID')
  return normalizeProfileRelationships(rows.filter(row => row.id.toLowerCase() !== id.toLowerCase()), options)
}

// Omit absent data rather than treating it as an empty list. Existing drafts and
// legacy profiles must never accidentally clear stored relationships.
export function profileRelationshipFields(value, options) {
  if (!value || !Object.hasOwn(value, PROFILE_RELATIONSHIP_FIELD)) return {}
  if (value[PROFILE_RELATIONSHIP_FIELD] === undefined) return {}
  return { [PROFILE_RELATIONSHIP_FIELD]: normalizeProfileRelationships(value[PROFILE_RELATIONSHIP_FIELD], options) }
}

// Only explicitly edited lists belong in a save job; loading an existing list
// for display must not turn an unrelated character edit into a replacement.
export function profileRelationshipDraftFields(value, options) {
  if (value?.profile_relationships_changed !== true) return {}
  const fields = profileRelationshipFields(value, options)
  if (!Object.hasOwn(fields, PROFILE_RELATIONSHIP_FIELD)) throw fail('PROFILE_RELATIONSHIP_INVALID_DRAFT')
  return {
    ...fields,
    profile_relationships_changed: true,
    ...(typeof value.profile_relationships_expected_updated_at === 'string'
      ? {profile_relationships_expected_updated_at:value.profile_relationships_expected_updated_at}
      : {}),
  }
}
