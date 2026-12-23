import test from 'node:test'
import assert from 'node:assert/strict'

import {
  DELIVERY_INTERVAL,
  DELIVERY_LIMIT,
  deliveryDay,
  selectDeliveryEvents,
} from '../src/services/smartDistribution/distributionDeliveryPolicy.js'

const now = Date.UTC(2026, 11, 23, 5)

const storyId = i =>
  `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`

const event = (i, action = 'impression') => ({
  storyId: storyId(i),
  action,
  section: 'you_might_like',
  at: now,
})

test('Delivery interval is 15 minutes', () => {
  assert.equal(DELIVERY_INTERVAL, 900000)
})

test('Delivery batch never exceeds 100', () => {
  const rows = Array.from(
    { length: 200 },
    (_, i) => event(i)
  )

  assert.equal(DELIVERY_LIMIT, 100)

  assert.equal(
    selectDeliveryEvents(rows, new Set(), now).length,
    100
  )
})

test('Duplicate impressions are removed', () => {
  const rows = Array.from(
    { length: 20 },
    () => event(1)
  )

  assert.equal(
    selectDeliveryEvents(rows, new Set(), now).length,
    1
  )
})

test('Previously sent events are excluded', () => {
  const sent = new Set([
    `${storyId(1)}:impression`,
  ])

  assert.equal(
    selectDeliveryEvents([event(1)], sent, now).length,
    0
  )
})

test('Impression and click remain separate', () => {
  assert.equal(
    selectDeliveryEvents(
      [event(1), event(1, 'click')],
      new Set(),
      now
    ).length,
    2
  )
})

test('Qualified reads are not sent again', () => {
  assert.equal(
    selectDeliveryEvents(
      [event(1, 'qualified_read')],
      new Set(),
      now
    ).length,
    0
  )
})

test('Invalid story IDs are rejected', () => {
  assert.equal(
    selectDeliveryEvents(
      [{ ...event(1), storyId: 'invalid' }],
      new Set(),
      now
    ).length,
    0
  )
})

test('Previous day events are excluded', () => {
  assert.equal(
    selectDeliveryEvents(
      [{ ...event(1), at: now - 86400000 }],
      new Set(),
      now
    ).length,
    0
  )
})

test('Other sections are excluded', () => {
  assert.equal(
    selectDeliveryEvents(
      [{ ...event(1), section: 'trending' }],
      new Set(),
      now
    ).length,
    0
  )
})

test('Delivery uses Cambodia calendar day', () => {
  assert.equal(
    deliveryDay(Date.UTC(2026, 11, 22, 17)),
    '2026-12-23'
  )
})
