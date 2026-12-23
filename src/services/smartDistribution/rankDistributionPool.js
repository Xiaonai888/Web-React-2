import { selectStories } from './ranking.js'
import { readProfile } from './profileStore.js'
import { loadSeen } from './seenList.js'

const VALID_STATES = new Set([
  'testing',
  'growing',
  'stable',
  'retesting',
  'cooling',
])

export function rankDistributionPool(
  stories,
  {
    scope,
    limit = 12,
    reserved = new Set(),
    states = {},
  } = {}
) {
  const now = Date.now()

  const pool = Array.isArray(stories)
    ? stories.slice(0, 1000)
    : []

  const lifecycleStates = Object.create(null)

  for (const story of pool) {
    const id = String(story?.id || '')
    const state = story?.distribution_state

    if (!id || !state) continue
    if (!VALID_STATES.has(state.status)) continue

    lifecycleStates[id] = {
      status: state.status,
      performance: Math.max(
        0,
        Math.min(10, Number(state.performance) || 0)
      ),
      nextTestAt: Number(state.nextTestAt) || null,
    }
  }

  return selectStories({
    pool,
    profile: scope ? readProfile(scope, now) : {},
    seen: scope ? loadSeen(scope, now) : {},
    states: {
      ...lifecycleStates,
      ...states,
    },
    reserved,
    limit,
    now,
  })
}
