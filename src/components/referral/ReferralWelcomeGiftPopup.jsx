import React, {useEffect, useRef} from 'react'
const labels = {
  en:{title:'Referral Welcome Gift',body:'You have successfully joined a referral. Enjoy your one-time welcome gift!',coins:'Coins',vouchers:'Vouchers',claim:'Claim Reward',claiming:'Claiming…',later:'Later',note:'Your gift is also saved in your Mail.',error:'Unable to claim. Please try again or open Mail.'},
  km:{title:'កាដូស្វាគមន៍ Referral',body:'អ្នកបានភ្ជាប់ Referral ដោយជោគជ័យ! សូមទទួលកាដូស្វាគមន៍របស់អ្នក។',coins:'កាក់',vouchers:'វ៉ូឈ័រ',claim:'ទទួលរង្វាន់',claiming:'កំពុងទទួល…',later:'ពេលក្រោយ',note:'កាដូរបស់អ្នកត្រូវបានរក្សាទុកក្នុង Mail ផងដែរ។',error:'មិនអាចទទួលរង្វាន់បាន។ សូមព្យាយាមម្តងទៀត ឬចូល Mail។'},
}
export default function ReferralWelcomeGiftPopup({gift,locale='en',busy=false,error=false,onClaim,onLater}) {
  const dialog=useRef(null), t=labels[locale]??labels.en
  useEffect(()=>{
    const node=dialog.current
    if(!node)return
    if(!node.open)node.showModal()
    return ()=>{if(node.open)node.close()}
  },[])
  return <dialog ref={dialog} aria-labelledby="referral-gift-title" aria-describedby="referral-gift-description" onCancel={e=>{e.preventDefault();if(!busy)onLater()}} className="fixed inset-0 m-auto max-h-[calc(100dvh-32px)] w-[calc(100%-40px)] max-w-[380px] overflow-y-auto rounded-[26px] border-0 bg-white px-6 pb-6 pt-7 text-center text-[#222] shadow-2xl backdrop:bg-black/60">
    <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#fff8ce] text-[#b18b00]"><i className="fa-solid fa-gift text-[26px]" aria-hidden="true"/></div>
    <h2 id="referral-gift-title" className="mt-4 text-[20px] font-bold">{t.title}</h2>
    <p id="referral-gift-description" className="mt-3 text-[13px] font-normal leading-6 text-[#777]">{t.body}</p>
    <div className="mt-5 grid grid-cols-2 gap-3">
      {[[gift.coins,t.coins,'Shadow%20Coin.svg'],[gift.vouchers,t.vouchers,'Voucher.svg']].map(([amount,label,icon])=><div key={icon} className="flex flex-col items-center gap-1"><img src={`/assets/Icons/${icon}`} alt="" width="32" height="32"/><strong className="text-[21px] tabular-nums">{amount.toLocaleString('en-US')}</strong><span className="text-[12px] text-[#777]">{label}</span></div>)}
    </div>
    {error&&<p role="alert" className="mt-4 text-[12px] text-[#b42318]">{t.error}</p>}
    <div className="mt-6 flex flex-col gap-3">
      <button type="button" disabled={busy} onClick={onClaim} className="h-12 w-full rounded-full bg-[#FFD500] text-[14px] font-semibold text-[#222] transition active:scale-[0.98] disabled:opacity-60">{busy?t.claiming:t.claim}</button>
      <button type="button" disabled={busy} onClick={onLater} className="h-12 w-full rounded-full border border-[#e5e5e5] bg-white text-[14px] font-medium text-[#222] transition active:scale-[0.98] disabled:opacity-60">{t.later}</button>
    </div>
    <p className="mt-3 text-[11px] leading-5 text-[#777]">{t.note}</p>
  </dialog>
}
