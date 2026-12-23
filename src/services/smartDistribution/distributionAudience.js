import { deliveryIdentity } from './distributionDeliveryIdentity.js'

const VALID = /^v1:[0-7]$/
const PREFIX = 'shadow:distribution:audience:v1:'
const TTL = 7 * 86400000

export function saveDistributionAudience(audience, scope) {
  if (!VALID.test(audience) || !scope) return false

  try {
    localStorage.setItem(
      PREFIX + encodeURIComponent(scope),
      JSON.stringify({
        audience,
        expiresAt: Date.now() + TTL,
      })
    )
    return true
  } catch {
    return false
  }
}

export function readDistributionAudience() {
  try {
    const identity = deliveryIdentity()
    if (!identity) return null

    const key = PREFIX + encodeURIComponent(identity.scope)
    const raw = localStorage.getItem(key)
    if (!raw) return null

    const data = JSON.parse(raw)

    if (
      !VALID.test(data.audience) ||
      !Number.isFinite(data.expiresAt) ||
      data.expiresAt <= Date.now()
    ) {
      localStorage.removeItem(key)
      return null
    }

    return data.audience
  } catch {
    return null
  }
}
