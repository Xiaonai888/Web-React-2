import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyDailySpinToTaskCenter, applyFeatureChangeLedger } from '../scripts/applyDailySpinTaskCenter.mjs'

const original = `import DailyGiftRewardPopup from '../components/DailyGiftRewardPopup'\n` +
  `export default function TaskCenterPage(){\n` +
  `  return <main>\n` +
  `            {rewards.map((reward) => (\n` +
  `              <DayReward key={reward.day} reward={reward} />\n` +
  `            ))}\n` +
  `        </section>\n` +
  `        <section>Other functionality</section>\n` +
  `  </main>\n}`

test('inserts Daily Spin immediately after Daily Check-in without deleting other sections', () => {
  const result = applyDailySpinToTaskCenter(original)
  assert.equal(result.changed, true)
  assert.equal((result.source.match(/<DailySpinTaskPanel/g) || []).length, 1)
  assert.match(result.source, /Other functionality/)
  assert.ok(result.source.indexOf('<DailySpinTaskPanel') > result.source.indexOf('rewards.map'))
  assert.ok(result.source.indexOf('<DailySpinTaskPanel') < result.source.indexOf('Other functionality'))
})

test('repeat patch leaves file unchanged', () => {
  const first = applyDailySpinToTaskCenter(original)
  const second = applyDailySpinToTaskCenter(first.source)
  assert.equal(second.changed, false)
  assert.equal(second.source, first.source)
})

test('unrecognized source is rejected without destructive replacement', () => {
  assert.throws(() => applyDailySpinToTaskCenter('export default function Nope(){}'), /ANCHOR_MISSING/)
})

test('ledger change is append-only and idempotent', () => {
  const old = JSON.stringify({ schemaVersion: 1, repository: 'Xiaonai888/Web-React-2', changes: [{ changeId: 'older' }] })
  const first = applyFeatureChangeLedger(old)
  assert.equal(first.changed, true)
  const list = JSON.parse(first.source).changes
  assert.equal(list.length, 2)
  assert.equal(list[0].changeId, 'older')
  assert.equal(list[1].appImpact, 'required')
  assert.equal(applyFeatureChangeLedger(first.source).changed, false)
})
