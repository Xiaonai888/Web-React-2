// Owner-only UI and offline payload projection. Server remains authoritative.
const PRIVATE_PROFILE = /^https:\/\/character-media\.invalid\/author-characters\/profile\/[A-Za-z0-9_-]{1,128}\/[0-9]{10,17}-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$/
export function validConsentTimestamp(value) {
  return typeof value === 'string' && value.length <= 40 && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/.test(value) && Number.isFinite(Date.parse(value))
}
export function consentFields(value) {
  if (value?.seo_profile_consent !== true && value?.seo_profile_consent !== false) return {}
  if (!value.seo_profile_consent || value.visibility !== 'public') return { seo_profile_consent: false }
  return { seo_profile_consent: true, ...(validConsentTimestamp(value.seo_profile_expected_updated_at) ? {seo_profile_expected_updated_at: value.seo_profile_expected_updated_at} : {}) }
}
export function profileConsentEligibility(draft, profile, character) {
  const reasons = []

  if (draft?.visibility !== 'public') {
    reasons.push('PUBLIC_VISIBILITY_REQUIRED')
  }

  if (!profile?.file && !profile?.url) {
    reasons.push('PROFILE_PHOTO_MISSING')
  } else if (
    !profile?.file &&
    !PRIVATE_PROFILE.test(profile?.url || '')
  ) {
    reasons.push('PROFILE_REFERENCE_UNSUPPORTED')
  }

  if (character?.id) {
    if (typeof character.seo_profile_enabled !== 'boolean') {
      reasons.push('CHARACTER_SEO_METADATA_MISSING')
    }

    if (!validConsentTimestamp(character.updated_at)) {
      reasons.push('CHARACTER_TIMESTAMP_INVALID')
    }
  }

  return {
    canEnable: reasons.length === 0,
    reasons
  }
}

export function canEnableProfileConsent(draft, profile, character) {
  return profileConsentEligibility(
    draft,
    profile,
    character
  ).canEnable
}

export function profileConsentChecked(draft, profile, character) {
  if (draft?.visibility !== 'public' || (!profile?.file && !profile?.url)) return false
  if (typeof draft.seo_profile_consent === 'boolean') return draft.seo_profile_consent
  return character?.seo_profile_enabled === true && !profile.file && profile.url === character.profile_url
}
export function profileConsentDecision(checked, draft, profile, character) {
  if (!checked) return {seo_profile_consent:false,seo_profile_expected_updated_at:undefined}
  if (!canEnableProfileConsent(draft,profile,character)) return {}
  return {seo_profile_consent:true,seo_profile_expected_updated_at:character?.id ? character.updated_at : undefined}
}
export function restoredConsentFields(saved, character) {
  const fields = consentFields(saved)
  if (fields.seo_profile_consent === true && character?.id && (!validConsentTimestamp(character.updated_at) || fields.seo_profile_expected_updated_at !== character.updated_at)) {
    // Never replace a stale timestamp with a fresh one. Require a new explicit click.
    return {seo_profile_consent:undefined,seo_profile_expected_updated_at:undefined}
  }
  return fields
}
