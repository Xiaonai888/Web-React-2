import { readDistributionEvents } from './distributionEventBuffer.js';
// Diagnostic counts for this browser only, not platform-wide analytics.
export function getDistributionLocalReport(scope, now = Date.now()) {
  const stories = new Map();
  for (const event of readDistributionEvents(scope, now)) {
    const row = stories.get(event.storyId) || {storyId:event.storyId, impression:0, click:0, qualified_read:0};
    row[event.action] += 1;
    stories.set(event.storyId, row);
  }
  return [...stories.values()].sort((a,b) => b.impression-a.impression || a.storyId.localeCompare(b.storyId)).slice(0,10);
}
