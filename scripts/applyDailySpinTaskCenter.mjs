/**
 * One-time, guarded source integration for Shadow Daily Spin Batch 07.
 * Run from the Web-React-2 repository root using:
 *   node scripts/applyDailySpinTaskCenter.mjs
 * The script modifies only TaskCenterPage.jsx and the existing feature-sync ledger.
 * This script is NOT loaded in the browser and performs no API calls.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const IMPORT_LINE = "import DailySpinTaskPanel from '../components/dailySpin/DailySpinTaskPanel'"
const CHECK_IN_ANCHOR = '            {rewards.map((reward) => ('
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
        />
`

export function applyDailySpinToTaskCenter(original) {
  if (typeof original !== 'string' || !original.includes(CHECK_IN_ANCHOR)) {
    throw new Error('TASK_CENTER_ANCHOR_MISSING: Refusing to alter an unknown version')
  }
  const firstImport = "import DailyGiftRewardPopup from '../components/DailyGiftRewardPopup'"
  if (!original.includes(firstImport)) throw new Error('TASK_CENTER_IMPORT_MISSING')
  if (original.includes('<DailySpinTaskPanel')) return { source: original, changed: false }
  let updated = original.replace(firstImport, `${firstImport}\n${IMPORT_LINE}`)
  const index = updated.indexOf(CHECK_IN_ANCHOR)
  const closing = updated.indexOf('        </section>', index)
  if (closing < 0 || closing - index > 1800) {
    throw new Error('CHECK_IN_SECTION_CHANGED: Refusing to insert in an unknown section')
  }
  const after = closing + '        </section>'.length
  updated = updated.slice(0, after) + '\n' + INSERT + updated.slice(after)
  if ((updated.match(/<DailySpinTaskPanel/g) || []).length !== 1) {
    throw new Error('DAILY_SPIN_DUPLICATE_INSERTION')
  }
  return { source: updated, changed: true }
}

export function applyFeatureChangeLedger(original) {
  const data = JSON.parse(original)
  if (!Array.isArray(data.changes) || data.repository !== 'Xiaonai888/Web-React-2') {
    throw new Error('FEATURE_LEDGER_SCHEMA_UNKNOWN')
  }
  const changeId = 'task-center-daily-spin-api-20261229'
  if (data.changes.some((item) => item.changeId === changeId)) {
    return { source: original, changed: false }
  }
  data.changes.push({
    changeId,
    featureId: 'TASK_CENTER_DAILY_SPIN',
    kind: 'feature',
    appImpact: 'required',
    summary: 'Adds reader Daily Spin beneath Daily Check-in with server-issued Coin/Voucher rewards, one free spin and up to five Diamond episode unlock credits each Cambodia day. Existing Mine Spin game is unchanged. Native parity pending.',
    paths: [
      'src/pages/TaskCenterPage.jsx',
      'src/components/dailySpin/DailySpinTaskPanel.jsx',
      'src/components/dailySpin/DailySpinWheel.jsx',
      'src/components/dailySpin/DailySpinRewardPopup.jsx',
      'scripts/applyDailySpinTaskCenter.mjs',
      'tests/dailySpinTaskCenter.test.mjs',
    ],
    tests: 'Node integration marker tests (4 pass) and TypeScript JSX syntax checks (3 pass); full Vite build and production runtime test pending',
  })
  return { source: JSON.stringify(data, null, 2) + '\n', changed: true }
}

function execute() {
  const root = process.cwd()
  const page = resolve(root, 'src/pages/TaskCenterPage.jsx')
  const ledger = resolve(root, 'feature-sync/feature-changes.json')
  const current = readFileSync(page, 'utf8')
  const previousLedger = readFileSync(ledger, 'utf8')
  // Complete BOTH validations before writing either file.
  const nextPage = applyDailySpinToTaskCenter(current)
  const nextLedger = applyFeatureChangeLedger(previousLedger)
  if (nextPage.changed) writeFileSync(page, nextPage.source, 'utf8')
  if (nextLedger.changed) writeFileSync(ledger, nextLedger.source, 'utf8')
  console.log(JSON.stringify({ page_updated: nextPage.changed, feature_sync_updated: nextLedger.changed }))
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) execute()
