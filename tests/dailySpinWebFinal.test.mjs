import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  applyDailySpinToTaskCenter, applyFeatureChangeLedger, integrateWebFiles,
} from '../scripts/applyDailySpinTaskCenter.mjs'

const original = `import DailyGiftRewardPopup from '../components/DailyGiftRewardPopup'\n` +
  `export default function TaskCenterPage(){\n` +
  `return <main>\n<section>\n` +
  `            {rewards.map((reward) => (\n` +
  `              <DayReward key={reward.day} />\n` +
  `            ))}\n` +
  `        </section>\n` +
  `        <section>Other Task Center rewards remain</section>\n</main>\n}`
const ledger = JSON.stringify({
  schemaVersion: 1,
  repository: 'Xiaonai888/Web-React-2',
  changes: [{ changeId: 'preserve-history', featureId: 'OLDER_FEATURE' }],
})

test('Daily Spin is mounted once immediately after Daily Check-in and before other rewards', () => {
  const { source, changed } = applyDailySpinToTaskCenter(original)
  assert.equal(changed, true)
  assert.equal((source.match(/<DailySpinTaskPanel/g) || []).length, 1)
  assert.equal((source.match(/import DailySpinTaskPanel from/g) || []).length, 1)
  assert.ok(source.indexOf('<DailySpinTaskPanel') > source.indexOf('rewards.map'))
  assert.ok(source.indexOf('<DailySpinTaskPanel') < source.indexOf('Other Task Center'))
  assert.match(source, /onWalletUpdate/)
  assert.match(source, /onContinueReading/)
})

test('both page and feature change ledger are idempotent', () => {
  const first = integrateWebFiles(original, ledger)
  assert.equal(first.nextPage.changed, true)
  assert.equal(first.nextLedger.changed, true)
  const again = integrateWebFiles(first.nextPage.source, first.nextLedger.source)
  assert.equal(again.nextPage.changed, false)
  assert.equal(again.nextLedger.changed, false)
})

test('partial source integration is rejected rather than silently accepted', () => {
  assert.throws(() => applyDailySpinToTaskCenter(original.replace(
    'return <main>', 'return <main><DailySpinTaskPanel />',
  )), /PARTIAL_INTEGRATION/)
})

test('multiple Daily Spin mounts are rejected', () => {
  const first = applyDailySpinToTaskCenter(original).source
  const duplicated = first.replace('<DailySpinTaskPanel', '<DailySpinTaskPanel /><DailySpinTaskPanel')
  assert.throws(() => applyDailySpinToTaskCenter(duplicated), /DUPLICATE/)
})

test('unexpected page structure is rejected', () => {
  assert.throws(() => applyDailySpinToTaskCenter('export default function Page(){}'), /ANCHOR_MISSING/)
})

test('ledger append preserves historical change entries and App impact', () => {
  const { source } = applyFeatureChangeLedger(ledger)
  const data = JSON.parse(source)
  assert.equal(data.changes.length, 2)
  assert.equal(data.changes[0].changeId, 'preserve-history')
  assert.equal(data.changes[1].appImpact, 'required')
  assert.ok(data.changes[1].paths.includes('src/pages/TaskCenterPage.jsx'))
})

test('unsupported ledger schema fails closed', () => {
  assert.throws(() => applyFeatureChangeLedger('{}'), /LEDGER_SCHEMA_UNKNOWN/)
})
