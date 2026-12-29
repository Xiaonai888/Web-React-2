/**
 * Applies the already-reviewed Task Center Daily Spin integration without
 * replacing the 100kB TaskCenterPage or disturbing other Task Center features.
 *
 * Run once from Web-React-2 root after uploading the Batch 07/08 files:
 *   node scripts/applyDailySpinTaskCenter.mjs --dry-run
 *   node scripts/applyDailySpinTaskCenter.mjs
 *   node scripts/applyDailySpinTaskCenter.mjs --check
 *
 * Does not deploy, fetch, call an API, or touch Backend. It writes ONLY the
 * existing TaskCenterPage.jsx and the feature-sync ledger on explicit apply.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const IMPORT = "import DailySpinTaskPanel from '../components/dailySpin/DailySpinTaskPanel'"
const IMPORT_AFTER = "import DailyGiftRewardPopup from '../components/DailyGiftRewardPopup'"
const CHECK_IN = '            {rewards.map((reward) => ('
const CLOSE_SECTION = '        </section>'
const INSERT = `

        <DailySpinTaskPanel
          onWalletUpdate={(walletData) => {
            setWallet((current) => ({
              coins: Number(walletData.coin_balance ?? walletData.gem_balance ?? current.coins),
              diamonds: Number(walletData.diamond_balance ?? current.diamonds),
              vouchers: Number(walletData.voucher_balance ?? current.vouchers),
            }))
            const key = String(storedUser?.id || storedUser?.user_id || 'reader-session')
            const state = window.__shadowTaskCenterOverviewState?.get?.(key)
            if (state) {
              state.lastSuccessAt = 0
              state.lastData = null
            }
          }}
          onContinueReading={() => navigate('/discover')}
        />`

export function applyDailySpinToTaskCenter(source) {
  if (typeof source !== 'string' || !source.includes(IMPORT_AFTER)
    || !source.includes(CHECK_IN)) {
    throw new Error('TASK_CENTER_ANCHOR_MISSING: Refusing to alter an unknown page')
  }
  const hasMount = source.includes('<DailySpinTaskPanel')
  const hasImport = source.includes(IMPORT)
  if (hasMount !== hasImport) {
    throw new Error('DAILY_SPIN_PARTIAL_INTEGRATION: Fix the existing page manually')
  }
  if (hasMount) {
    if ((source.match(/<DailySpinTaskPanel/g) || []).length !== 1
      || (source.match(/import DailySpinTaskPanel from/g) || []).length !== 1) {
      throw new Error('DAILY_SPIN_DUPLICATE_INTEGRATION')
    }
    return { source, changed: false }
  }
  if (source.indexOf(CHECK_IN) !== source.lastIndexOf(CHECK_IN)) {
    throw new Error('DAILY_SPIN_MULTIPLE_CHECKIN_ANCHORS')
  }
  const start = source.indexOf(CHECK_IN)
  const close = source.indexOf(CLOSE_SECTION, start)
  if (close < 0 || close - start > 1800) {
    throw new Error('TASK_CENTER_CHECKIN_SECTION_CHANGED')
  }
  const next = source.replace(IMPORT_AFTER, `${IMPORT_AFTER}\n${IMPORT}`)
  const newStart = next.indexOf(CHECK_IN)
  const newClose = next.indexOf(CLOSE_SECTION, newStart) + CLOSE_SECTION.length
  const updated = next.slice(0, newClose) + INSERT + next.slice(newClose)
  if ((updated.match(/<DailySpinTaskPanel/g) || []).length !== 1) {
    throw new Error('DAILY_SPIN_INTEGRATION_VERIFICATION_FAILED')
  }
  return { source: updated, changed: true }
}

export function applyFeatureChangeLedger(source) {
  const data = JSON.parse(source)
  if (data?.repository !== 'Xiaonai888/Web-React-2'
    || data?.schemaVersion !== 1 || !Array.isArray(data?.changes)) {
    throw new Error('FEATURE_SYNC_LEDGER_SCHEMA_UNKNOWN')
  }
  const changeId = 'task-center-daily-spin-api-20261229'
  if (data.changes.some((change) => change.changeId === changeId)) {
    return { source, changed: false }
  }
  data.changes.push({
    changeId,
    featureId: 'TASK_CENTER_DAILY_SPIN',
    kind: 'feature',
    appImpact: 'required',
    summary: 'Task Center Daily Spin after Daily Check-in; authenticated server reward, 1 free daily and at most 5 Diamond unlock spins. Existing Mine Spin unchanged. Shadow App parity is not yet verified.',
    paths: [
      'src/pages/TaskCenterPage.jsx',
      'src/components/dailySpin/DailySpinTaskPanel.jsx',
      'src/components/dailySpin/DailySpinWheel.jsx',
      'src/components/dailySpin/DailySpinRewardPopup.jsx',
      'src/components/dailySpin/dailySpin.css',
      'scripts/applyDailySpinTaskCenter.mjs',
      'tests/dailySpinWebFinal.test.mjs',
    ],
    tests: 'Node integration/unit tests; full Vite build and live reward testing must run before deployment',
  })
  return { source: `${JSON.stringify(data, null, 2)}\n`, changed: true }
}

export function integrateWebFiles(page, ledger) {
  // Verify BOTH source files before returning changes. Never silently fix an
  // unexpected page layout or erase historical feature change records.
  const nextPage = applyDailySpinToTaskCenter(page)
  const nextLedger = applyFeatureChangeLedger(ledger)
  return { nextPage, nextLedger }
}

function execute() {
  const args = process.argv.slice(2)
  if (args.some((arg) => !['--dry-run', '--check'].includes(arg))
    || (args.includes('--dry-run') && args.includes('--check'))) {
    throw new Error('Usage: node scripts/applyDailySpinTaskCenter.mjs [--dry-run|--check]')
  }
  const root = process.cwd()
  const pagePath = resolve(root, 'src/pages/TaskCenterPage.jsx')
  const ledgerPath = resolve(root, 'feature-sync/feature-changes.json')
  const originalPage = readFileSync(pagePath, 'utf8')
  const originalLedger = readFileSync(ledgerPath, 'utf8')
  const { nextPage, nextLedger } = integrateWebFiles(originalPage, originalLedger)

  if (args.includes('--check')) {
    if (nextPage.changed || nextLedger.changed) throw new Error('DAILY_SPIN_NOT_INTEGRATED')
  } else if (!args.includes('--dry-run')) {
    // Retain originals for rollback if a second filesystem write fails.
    try {
      if (nextPage.changed) writeFileSync(pagePath, nextPage.source, 'utf8')
      if (nextLedger.changed) writeFileSync(ledgerPath, nextLedger.source, 'utf8')
    } catch (error) {
      if (nextPage.changed) writeFileSync(pagePath, originalPage, 'utf8')
      if (nextLedger.changed) writeFileSync(ledgerPath, originalLedger, 'utf8')
      throw error
    }
  }
  console.log(JSON.stringify({
    mode: args.includes('--check') ? 'check' : args.includes('--dry-run') ? 'dry-run' : 'apply',
    page_updated: nextPage.changed, feature_sync_updated: nextLedger.changed,
  }))
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) execute()
