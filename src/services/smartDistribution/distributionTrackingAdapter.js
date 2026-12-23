import { getDistributionScope } from './distributionScope.js';
import { recordDistributionEvent } from './distributionEventBuffer.js';
import { acceptQualifiedInterest } from './qualifiedInterestBridge.js';
import { flushDistributionEvents } from './distributionDelivery.js';
import { deliveryIdentity } from './distributionDeliveryIdentity.js';

function recordAndDeliver(event) {
  const scope = getDistributionScope();

  const recorded = recordDistributionEvent(
    scope,
    event
  );

  const identity = deliveryIdentity();

  if (identity) {
    recordDistributionEvent(
      identity.scope,
      event
    );

    void flushDistributionEvents(
      identity.scope
    ).catch(() => {});
  }

  return recorded;
}

export function trackDistributionExposure({
  storyId,
  exposureId,
  section = 'you_might_like',
} = {}) {
  return recordAndDeliver({
    storyId,
    action: 'impression',
    section,
    cycleId: exposureId,
  });
}

export function trackDistributionClick({
  storyId,
  cycleId,
  section = 'you_might_like',
} = {}) {
  return recordAndDeliver({
    storyId,
    action: 'click',
    section,
    cycleId,
  });
}

// Only genuine accepted reads from existing tracking.
export function trackDistributionAcceptedRead({
  story,
  eventId,
  newlyAccepted,
  section = 'you_might_like',
} = {}) {
  if (
    newlyAccepted !== true ||
    !story?.id ||
    !eventId
  ) {
    return null;
  }

  const scope = getDistributionScope();

  if (
    !recordDistributionEvent(scope, {
      storyId: story.id,
      action: 'qualified_read',
      section,
      cycleId: eventId,
    })
  ) {
    return null;
  }

  return acceptQualifiedInterest({
    scope,
    story,
    eventId,
    newlyAccepted: true,
  });
}
