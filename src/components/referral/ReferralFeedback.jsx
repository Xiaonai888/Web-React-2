import React, {useEffect, useRef, useState, useCallback} from 'react'

// Ordinary UI notices only. Do not use this for uncertain money operations.
export function useReferralToast() {
  const [notice, setNotice] = useState(null)
  const sequence=useRef(0)
  const notify = useCallback((message, kind='success') => {
    if (message) setNotice({message, kind, id:++sequence.current})
  }, [])
  useEffect(() => {
    if (!notice) return undefined
    const timer = window.setTimeout(() => setNotice(null), 2500)
    return () => window.clearTimeout(timer)
  }, [notice])
  return {notice, notify}
}

export function ReferralToast({notice}) {
  if (!notice) return null
  return <div key={notice.id} className={`sr-toast sr-toast--${notice.kind==='error'?'error':'success'}`} role={notice.kind==='error'?'alert':'status'}>
    <i className={`fa-solid ${notice.kind==='error'?'fa-circle-exclamation':'fa-circle-check'}`} aria-hidden="true"/>
    <span>{notice.message}</span>
  </div>
}

export function ReferralDialog({title, closeLabel, onClose, children, actions}) {
  const ref=useRef(null)
  useEffect(() => {
    const node=ref.current
    const previous=document.activeElement
    if(node&&!node.open) node.showModal()
    return () => { if(node?.open)node.close(); if(previous?.isConnected)previous.focus() }
  }, [])
  return <dialog ref={ref} className="sr-dialog" aria-label={title} onCancel={event=>{event.preventDefault();onClose()}} onClick={event=>{if(event.target===ref.current)onClose()}}>
    <div className="sr-dialog-inner">
      <div className="sr-dialog-heading"><h2>{title}</h2><button type="button" className="sr-icon-button" onClick={onClose} aria-label={closeLabel}><i className="fa-solid fa-xmark" aria-hidden="true"/></button></div>
      <div className="sr-dialog-content">{children}</div>
      <div className="sr-dialog-actions">{actions}</div>
    </div>
  </dialog>
}

const rules={
  en:[['percent','10% commission','Earn from eligible paid episode unlocks only, based on the amount paid after discounts.'],['calendar','12 months','Commission applies for 12 months from each reader’s referral binding.'],['users','Unlimited referrals','There is no limit to how many readers you can invite.'],['shield-halved','Fair use','Self-referrals, fake accounts and fraudulent activity are prohibited.'],['link','One-time binding','A reader can join only one referral, and cannot change it later.'],['gift','Extra rewards','The first 10 qualified readers can unlock rewards when the reward program is active.'],['wallet','Withdraw or convert','Request a withdrawal from $10 or transfer earnings to your Reader Wallet.']],
  km:[['percent','កម្រៃជើងសារ 10%','ទទួលពីការដោះសោភាគដែលមានសិទ្ធិ ដោយគិតតាមចំនួនដែលបានចំណាយក្រោយបញ្ចុះតម្លៃ។'],['calendar','រយៈពេល 12 ខែ','ទទួលកម្រៃរយៈពេល 12 ខែ ចាប់ពីថ្ងៃអ្នកអានម្នាក់ៗបានភ្ជាប់។'],['users','មិនកំណត់ចំនួន','អាចណែនាំអ្នកអានបានដោយមិនកំណត់ចំនួន។'],['shield-halved','ការប្រើប្រាស់ត្រឹមត្រូវ','ហាមណែនាំខ្លួនឯង បង្កើតគណនីក្លែងក្លាយ ឬក្លែងបន្លំ។'],['link','ភ្ជាប់តែម្តង','អ្នកអានម្នាក់អាចភ្ជាប់តែម្តងគត់ និងមិនអាចប្តូរបាន។'],['gift','រង្វាន់បន្ថែម','អ្នកអានមានសិទ្ធិ 10 នាក់ដំបូងអាចផ្តល់រង្វាន់ នៅពេលកម្មវិធីរង្វាន់សកម្ម។'],['wallet','ដកប្រាក់ ឬផ្ទេរ','ស្នើដកប្រាក់ចាប់ពី $10 ឬផ្ទេរចំណូលទៅកាបូបអ្នកអាន។']]
}
export function ReferralHelpDialog({locale,t,onClose}) {
  const kh=locale==='km'
  return <ReferralDialog title={t.help} closeLabel={t.close} onClose={onClose} actions={<button type="button" className="sr-button sr-primary" onClick={onClose}>{kh?'យល់ហើយ':'Got it'}</button>}>
    <ul className="sr-help-rules">{rules[kh?'km':'en'].map(([icon,title,description])=><li key={icon}><span className="sr-help-icon"><i className={`fa-solid fa-${icon}`} aria-hidden="true"/></span><div><strong>{title}</strong><p>{description}</p></div></li>)}</ul>
  </ReferralDialog>
}
