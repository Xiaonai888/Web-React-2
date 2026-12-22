import { getDistributionScope } from './distributionScope.js';
import { recordDistributionEvent } from './distributionEventBuffer.js';
import { acceptQualifiedInterest } from './qualifiedInterestBridge.js';
export function trackDistributionExposure({storyId, exposureId, section='you_might_like'} = {}) {
  return recordDistributionEvent(getDistributionScope(), {storyId, action:'impression', section, cycleId:exposureId});
}
export function trackDistributionClick({storyId, cycleId, section='you_might_like'} = {}) {
  return recordDistributionEvent(getDistributionScope(), {storyId, action:'click', section, cycleId});
}
// Caller must supply a genuine newly accepted event from existing read tracking.
export function trackDistributionAcceptedRead({story, eventId, newlyAccepted, section='you_might_like'} = {}) {
  if (newlyAccepted !== true || !story?.id || !eventId) return null;
  const scope = getDistributionScope();
  if (!recordDistributionEvent(scope, {storyId:story.id, action:'qualified_read', section, cycleId:eventId})) return null;
  return acceptQualifiedInterest({scope, story, eventId, newlyAccepted:true});
}
