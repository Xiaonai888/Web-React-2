import { readDistributionEvents } from './distributionEventBuffer.js'
import { deliveryIdentity } from './distributionDeliveryIdentity.js'
import { readDeliveryState, saveDeliveryState } from './distributionDeliveryStore.js'

import {
  DELIVERY_INTERVAL,
  selectDeliveryEvents,
  deliveryDay,
} from './distributionDeliveryPolicy.js'

import {
  sendDistributionBatch,
} from './distributionDeliveryApi.js'

let pending = false
let timer = null

const enabled = () =>
  import.meta.env.VITE_SHADOW_DISTRIBUTION_TRACKING_ENABLED === 'true'

function clearScheduledDelivery() {
  if (timer !== null) {
    clearTimeout(timer)
    timer = null
  }
}

function scheduleDelivery(scope, delay) {
  if (!enabled()) return

  clearScheduledDelivery()

  timer = setTimeout(() => {
    timer = null

    void flushDistributionEvents(scope)
      .catch(() => {})
  }, Math.max(1000, delay))
}

export async function flushDistributionEvents(
  expectedScope
) {
  if (
    !enabled() ||
    pending ||
    navigator.onLine === false
  ) {
    return false
  }

  const identity = deliveryIdentity()

  if (
    !identity ||
    (
      expectedScope &&
      identity.scope !== expectedScope
    )
  ) {
    return false
  }

  const now = Date.now()

  const state = readDeliveryState(
    identity.scope,
    now
  )

  const batch = selectDeliveryEvents(
    readDistributionEvents(identity.scope, now),
    state.sent,
    now
  )

  if (!batch.length) {
    clearScheduledDelivery()
    return false
  }

  const elapsed = now - state.lastAttempt

  if (elapsed < DELIVERY_INTERVAL) {
    scheduleDelivery(
      identity.scope,
      DELIVERY_INTERVAL - elapsed
    )

    return false
  }

  clearScheduledDelivery()
  pending = true

  try {
    state.lastAttempt = now

    if (
      !saveDeliveryState(
        identity.scope,
        state,
        now
      )
    ) {
      return false
    }

    const success = await sendDistributionBatch(
      batch.map(([, event]) => event),
      identity.headers
    )

    if (!success) return false

    if (
      deliveryDay(Date.now()) !== deliveryDay(now)
    ) {
      return false
    }

    for (const [key] of batch) {
      state.sent.add(key)
    }

    saveDeliveryState(
      identity.scope,
      state,
      now
    )

    const currentIdentity = deliveryIdentity()

    if (
      currentIdentity?.scope === identity.scope
    ) {
      const remaining = selectDeliveryEvents(
        readDistributionEvents(
          identity.scope,
          Date.now()
        ),
        state.sent,
        Date.now()
      )

      if (remaining.length) {
        scheduleDelivery(
          identity.scope,
          DELIVERY_INTERVAL
        )
      }
    }

    return true

  } catch {
    return false

  } finally {
    pending = false
  }
}

if (
  typeof window !== 'undefined' &&
  enabled()
) {
  window.addEventListener('online', () => {
    void flushDistributionEvents()
      .catch(() => {})
  })

  window.addEventListener('pageshow', () => {
    void flushDistributionEvents()
      .catch(() => {})
  })

  document.addEventListener(
    'visibilitychange',
    () => {
      if (
        document.visibilityState === 'visible'
      ) {
        void flushDistributionEvents()
          .catch(() => {})
      }
    }
  )
}
