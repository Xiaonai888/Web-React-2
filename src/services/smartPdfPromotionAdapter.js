import { getStoryLanguageId } from '../utils/storyLanguage'
import { getSmartFreeUnlockInterests } from './advertisements/smartFreeUnlockPresentation'
import { fetchAuthorStorePdfOwnership, hasAuthorStoreReaderSession } from './authorStorePdfOwnershipApi'
import {
  fetchSmartPdfPromotion, fetchSmartPdfPromotionVersion, getSmartPdfPromotionReaderKey,
} from './smartPdfPromotionApi'
import {
  getSmartPdfReservedIds, readSmartPdfPromotionQueue, saveSmartPdfPromotionQueue,
} from './smartPdfPromotionQueue'
import { queueSmartPdfPromotionEvent } from './smartPdfPromotionTracking'

const VALID_PLACEMENTS = new Set(['stories', 'manga', 'discover'])
const PROOF = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/
const inFlight = new Map()
const RETRY_MS = 10000
const PDF_VALIDATION_MS = 5 * 60 * 1000
const retryAfter = new Map()
const issuedProofs = new Map()

function validatePlacement(placement) {
  if (!VALID_PLACEMENTS.has(placement)) throw new TypeError('Invalid PDF placement')
}

function hasTrackingProofs(promotions) {
  return Array.isArray(promotions) && promotions.every((offer) => {
    const value = offer?.smart_pdf_event_proof
    return typeof value === 'string' && value.length >= 70 && value.length <= 1024 && PROOF.test(value)
  })
}

function storeIssuedProofs(scope, selection) {
  if (!hasTrackingProofs(selection.promotions)) throw new Error('PDF tracking proofs are missing')
  const key = `${scope.readerKey}:${scope.language}:${scope.placement}`
  if (issuedProofs.size >= 15) issuedProofs.delete(issuedProofs.keys().next().value)
  issuedProofs.set(key, {
    rotationKey: String(selection.rotation_key),
    proofs: new Map(selection.promotions.map((offer) => [String(offer.product_id), offer.smart_pdf_event_proof])),
  })
}

function eventProofFor(placement, rotationKey, productId) {
  const readerKey = getSmartPdfPromotionReaderKey()
  const language = getStoryLanguageId()
  const key = `${readerKey}:${language}:${placement}`
  const record = issuedProofs.get(key)
  if (!record || record.rotationKey !== String(rotationKey)) return ''
  return record.proofs.get(String(productId)) || ''
}

async function remainingOwnedSafe(promotions) {
  if (!hasAuthorStoreReaderSession() || !promotions.length) return promotions
  const result = await fetchAuthorStorePdfOwnership(promotions.map((offer) => offer.product_id))
  if (result.authenticated !== true) throw new Error('PDF purchase status could not be verified')
  const visible = new Set(result.products.filter((entry) =>
    entry.product_type === 'pdf' && entry.state !== 'purchased'
  ).map((entry) => String(entry.product_id)))
  return promotions.filter((offer) => visible.has(String(offer.product_id)))
}

function identityScope(placement) {
  validatePlacement(placement)
  return { placement, language: getStoryLanguageId(), readerKey: getSmartPdfPromotionReaderKey() }
}

export function isSmartPdfPromotionFresh(
  selection,
  now = Date.now()
) {
  const validatedAt = Number(
    selection?.validatedAt || 0
  )

  const expiresAt = Date.parse(
    selection?.expires_at || ''
  )

  return Boolean(
    selection &&
    Number.isFinite(expiresAt) &&
    expiresAt > now &&
    validatedAt > 0 &&
    validatedAt <= now &&
    now - validatedAt < PDF_VALIDATION_MS
  )
}

export async function getPersonalizedSmartPdfPromotion({
  placement,
  interests = {},
  force = false,
  signal,
} = {}) {
  const scope = identityScope(placement)
  const scopeKey =
    `${scope.readerKey}:${scope.language}:${placement}`

  if (inFlight.has(scopeKey)) {
    return inFlight.get(scopeKey)
  }

  function assertCurrentScope() {
    if (
      scope.readerKey !== getSmartPdfPromotionReaderKey() ||
      scope.language !== getStoryLanguageId()
    ) {
      throw new Error(
        'PDF reader identity changed during loading'
      )
    }
  }

  const request = (async () => {
    const version =
      await fetchSmartPdfPromotionVersion({ signal })

    assertCurrentScope()

    const loaded = readSmartPdfPromotionQueue({
      ...scope,
      rotationKey: version.rotation_key,
    })

    const cached =
      loaded && hasTrackingProofs(loaded.promotions)
        ? loaded
        : null

    if (!force && isSmartPdfPromotionFresh(cached)) {
      const survivors = await remainingOwnedSafe(
        cached.promotions
      )

      assertCurrentScope()

      if (
        survivors.length === cached.promotions.length &&
        isSmartPdfPromotionFresh(cached)
      ) {
        storeIssuedProofs(scope, cached)

        return {
          ok: true,
          ...cached,
          promotion: cached.promotions[0] || null,
        }
      }
    }

    if (Date.now() < (retryAfter.get(scopeKey) || 0)) {
      throw new Error(
        'PDF recommendation is temporarily unavailable'
      )
    }

    const reserve = getSmartPdfReservedIds({
      language: scope.language,
      rotationKey: version.rotation_key,
      readerKey: scope.readerKey,
      excludePlacement: placement,
    })

    const excluded = [...new Set(reserve)].slice(0, 90)

    const selectedInterests =
      interests &&
      typeof interests === 'object' &&
      !Array.isArray(interests) &&
      Object.keys(interests).length
        ? interests
        : getSmartFreeUnlockInterests()

    const validatedAt = Date.now()

    let fresh

    try {
      fresh = await fetchSmartPdfPromotion({
        placement,
        interests: selectedInterests,
        excludeProductIds: excluded,
        signal,
      })

      retryAfter.delete(scopeKey)
    } catch (error) {
      retryAfter.set(
        scopeKey,
        Date.now() + RETRY_MS
      )

      throw error
    }

    assertCurrentScope()

    if (
      fresh.rotation_key !== version.rotation_key ||
      fresh.expires_at !== version.expires_at
    ) {
      throw new Error(
        'PDF promotion rotation changed during loading'
      )
    }

    const promotions = fresh.promotions
      .slice(0, 3)
      .map((offer, index) => ({
        ...offer,
        slot_position: index + 1,
      }))

    const selection = {
      ...fresh,
      validatedAt,
      promotions,
      promotion: promotions[0] || null,
    }

    if (!isSmartPdfPromotionFresh(selection)) {
      throw new Error('PDF promotion validation expired')
    }

    storeIssuedProofs(scope, selection)

    saveSmartPdfPromotionQueue({
      ...scope,
      selection,
    })

    return selection
  })().finally(() => {
    if (inFlight.get(scopeKey) === request) {
      inFlight.delete(scopeKey)
    }
  })

  inFlight.set(scopeKey, request)

  return request
}

export function queueSmartPdfVisibleOffers({ placement, rotationKey, productIds = [] } = {}) {
  validatePlacement(placement)
  for (const id of [...new Set(productIds)]) {
    const eventProof = eventProofFor(placement, rotationKey, id)
    if (!eventProof) continue
    queueSmartPdfPromotionEvent({ placement, rotationKey, eventType: 'impression', productId: id, eventProof })
  }
}

export function queueSmartPdfOfferClick({ placement, rotationKey, productId } = {}) {
  validatePlacement(placement)
  const eventProof = eventProofFor(placement, rotationKey, productId)
  if (!eventProof) return false
  return queueSmartPdfPromotionEvent({ placement, rotationKey, eventType: 'click', productId, eventProof })
}
