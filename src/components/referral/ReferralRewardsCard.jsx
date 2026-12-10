import React,{useState} from 'react'
import {decimal} from '../../pages/referralApi.js'

// Accept a trusted server policy only. Never substitute proposed SQL defaults.
function amount(value) {
  const s=String(value??'')
  return /^\d{1,10}$/.test(s)&&Number(s)<=1000000000?Number(s):null
}
function readPolicy(policy) {
  if(!policy||typeof policy!=='object')return null
  const values=[policy.coinsPerReader??policy.reader_coins,policy.vouchersPerReader??policy.reader_vouchers,policy.milestoneCoins??policy.milestone_coins,policy.milestoneVouchers??policy.milestone_vouchers].map(amount)
  if(values.some(v=>v===null))return null
  return {coins:values[0],vouchers:values[1],bonusCoins:values[2],bonusVouchers:values[3],enabled:policy.enabled===true,minDays:amount(policy.minAccountDays??policy.min_account_days),minUnlocks:amount(policy.minPaidUnlocks??policy.min_paid_unlocks)}
}
function RewardAmounts({coins,vouchers,t}) {
  return <div className="sr-reward-amounts"><div><img src="/assets/Icons/Shadow%20Coin.svg" alt="" width="24" height="24"/><span><strong>{decimal(coins)}</strong><small>{t.coins}</small></span></div><div><img src="/assets/Icons/Voucher.svg" alt="" width="24" height="24"/><span><strong>{decimal(vouchers)}</strong><small>{t.vouchers}</small></span></div></div>
}
export default function ReferralRewardsCard({slots=0,milestoneGranted=false,rewardPolicy,locale,t}) {
  const [selected,setSelected]=useState(1)
  const kh=locale==='km', count=Math.max(0,Math.min(10,Math.floor(Number(slots)||0)))
  const policy=readPolicy(rewardPolicy)
  const state=selected<=count?t.rewardReceived:kh?'មិនទាន់ទទួល':'Locked'
  const unknown=kh?'មិនទាន់មានព័ត៌មានចំនួនរង្វាន់។':'Reward amounts are currently unavailable.'
  const grand=kh?'រង្វាន់ធំ':'Grand Prize'
  return <section className="sr-card sr-reward-card">
    <div className="sr-split"><h2>{t.rewardTitle}</h2><strong className="sr-nowrap">{count}/10</strong></div>
    <p className="sr-muted">{kh?'រង្វាន់សម្រាប់អ្នកអានមានសិទ្ធិ 10 នាក់ដំបូងប៉ុណ្ណោះ។':'Extra rewards for the first 10 qualified readers.'}</p>
    <progress value={count} max="10" aria-label={t.rewardTitle}/>
    <div className="sr-reward-slots" role="group" aria-label={t.rewardTitle}>{Array.from({length:10},(_,i)=>i+1).map(n=><button key={n} type="button" className={`sr-reward-slot ${selected===n?'sr-selected':''} ${n<=count?'sr-received':''}`} aria-pressed={selected===n} aria-label={`${t.reader} ${n}${n<=count?`, ${t.rewardReceived}`:''}`} onClick={()=>setSelected(n)}><img
  src="/assets/Icons/Gift.svg"
  alt=""
  className={`h-6 w-6 object-contain ${
    n <= count ? 'opacity-55' : ''
  }`}
/><span>{n}</span></button>)}</div>
    <div className="sr-reward-detail"><div className="sr-split"><strong>{kh?`រង្វាន់អ្នកអានទី ${selected}`:`Reader ${selected} reward`}</strong><small>{state}</small></div>{policy?<><RewardAmounts coins={policy.coins} vouchers={policy.vouchers} t={t}/>{selected<=count&&<p className="sr-muted">{kh?'តម្លៃតាមគោលការណ៍បច្ចុប្បន្ន។ រង្វាន់ពិតនៅក្នុងប្រវត្តិ។':'Current policy amounts. See Rewards history for the actual grant.'}</p>}</>:<p className="sr-muted">{unknown}</p>}{selected===10&&<p className="sr-muted">{kh?'រួមទាំងរង្វាន់ធំខាងក្រោម។':'Plus the grand prize below.'}</p>}</div>
    <div className="sr-grand-prize"><div className="sr-grand-heading"><i className="fa-solid fa-trophy" aria-hidden="true"/><div><h2>{grand}</h2><p className="sr-muted">{kh?'បំពេញអ្នកអានមានសិទ្ធិ 10 នាក់':'Complete 10 qualified referrals'}</p></div><small>{milestoneGranted?t.rewardReceived:kh?'មិនទាន់ទទួល':'Locked'}</small></div>{policy?<><RewardAmounts coins={policy.bonusCoins} vouchers={policy.bonusVouchers} t={t}/><p className="sr-muted">{kh?'សរុបរង្វាន់តាមគោលការណ៍បច្ចុប្បន្ន៖':'Total at current reward rates:'} {decimal(policy.coins*10+policy.bonusCoins)} {t.coins} + {decimal(policy.vouchers*10+policy.bonusVouchers)} {t.vouchers}</p></>:<p className="sr-muted">{unknown}</p>}</div>
    {policy&&!policy.enabled&&<p className="sr-muted" role="status">{kh?'កម្មវិធីរង្វាន់មិនទាន់សកម្ម។':'The reward program is not currently active.'}</p>}
    {policy?.minDays!==null&&policy?.minDays!==undefined&&policy?.minUnlocks!==null&&policy?.minUnlocks!==undefined&&<p className="sr-muted">{kh?`លក្ខខណ្ឌ៖ គណនីយ៉ាងតិច ${policy.minDays} ថ្ងៃ និងការដោះសោបង់ប្រាក់មានសិទ្ធិ ${policy.minUnlocks} ភាគ ព្រមទាំងការផ្ទៀងផ្ទាត់សុវត្ថិភាព។`:`Qualification: account age of at least ${policy.minDays} days, ${policy.minUnlocks} eligible paid unlocks, and verification/fraud checks.`}</p>}
    <p className="sr-muted">{kh?'កម្រៃជើងសារមិនកំណត់ត្រឹម 10 នាក់នេះទេ។':'The 10-reader limit applies to bonus rewards, not commission.'}</p>
  </section>
}
