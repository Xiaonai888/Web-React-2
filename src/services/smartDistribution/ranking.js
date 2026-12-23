import { CONFIG, storyId } from './config.js';
import { affinity } from './readerMemory.js';
import { seenPenalty } from './seenList.js';

const ROTATION_MS = 60 * 60 * 1000;

function rotationScore(id, slot) {
  const value = `${slot}:${id}`;
  let hash = 2166136261;

  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  return (hash >>> 0) / 4294967296;
}

function resolveStoryState(state, now) {
  const current = state || {};

  if (current.status !== 'cooling') {
    return current;
  }

  const nextTestAt = Number(current.nextTestAt);

  if (
    Number.isFinite(nextTestAt) &&
    nextTestAt > 0 &&
    now >= nextTestAt
  ) {
    return {
      ...current,
      status: 'retesting',
    };
  }

  return current;
}

export function selectStories({
  pool = [],
  profile = {},
  seen = {},
  states = {},
  reserved = new Set(),
  limit = 10,
  now = Date.now(),
  audience = null,
} = {}) {
  const count = Math.max(
    0,
    Math.min(48, Math.floor(Number(limit) || 0))
  );

  if (!count || !Array.isArray(pool)) {
    return [];
  }

  const slot = Math.floor(now / ROTATION_MS);
  const unique = new Map();

  for (const story of pool.slice(0, CONFIG.poolLimit)) {
    const id = storyId(story);

    if (
      id &&
      !unique.has(id) &&
      !reserved.has(id)
    ) {
      unique.set(id, story);
    }
  }

  const candidates = [];

  for (const [id, story] of unique) {
    const state = resolveStoryState(
      states[id],
      now
    );

    if (state.status === 'cooling') {
      continue;
    }

    if (
      state.status === 'retesting' &&
      audience &&
      state.previousAudience === audience
    ) {
      continue;
    }

    const penalty = seenPenalty(
      seen,
      id,
      now
    );

    if (!Number.isFinite(penalty)) {
      continue;
    }

    const performance = Math.max(
      0,
      Math.min(
        10,
        Number(state.performance) || 0
      )
    );

    const score =
      affinity(profile, story, now) +
      performance -
      penalty;

    if (!Number.isFinite(score)) {
      continue;
    }

    candidates.push({
      id,
      story,
      state,
      score,
      rotation: rotationScore(id, slot),
    });
  }

  candidates.sort((a, b) =>
    b.score - a.score ||
    b.rotation - a.rotation ||
    a.id.localeCompare(b.id)
  );

  const result = [];

  function take(predicate, amount) {
    let added = 0;

    for (const candidate of candidates) {
      if (
        added >= amount ||
        result.length >= count
      ) {
        break;
      }

      if (
        reserved.has(candidate.id) ||
        !predicate(candidate)
      ) {
        continue;
      }

      reserved.add(candidate.id);
      result.push(candidate.story);
      added++;
    }
  }

  // Retest previously unsuccessful stories.
  take(
    (item) => item.state.status === 'retesting',
    Math.floor(count * 0.10)
  );

  // Give untested stories an opportunity.
  take(
    (item) =>
      !item.state.status ||
      item.state.status === 'testing',
    Math.ceil(count * 0.25)
  );

  // Keep successful stories available.
  take(
    (item) =>
      ['growing', 'stable'].includes(
        item.state.status
      ),
    Math.floor(count * 0.15)
  );

  // Fill remaining slots using reader affinity.
  take(() => true, count);

  return result;
}
