import { selectStories } from './ranking.js'
import { readProfile } from './profileStore.js'
import { loadSeen } from './seenList.js'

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

  return selectStories({
    pool: Array.isArray(stories) ? stories : [],
    profile: scope ? readProfile(scope, now) : {},
    seen: scope ? loadSeen(scope, now) : {},
    states,
    reserved,
    limit,
    now,
  })
}
