import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { icons } from './rewards'

export default function DailySpinRewardPopup({ reward, status, onClose, onAgain, onRead, t }) {
  const buttonRef = useRef(null)
  useEffect(() => {
    if (!reward) return
    const previousFocus = document.activeElement
    buttonRef.current?.focus()
    const onKey = (event) => {
      if (event.key === 'Escape') onClose()
      if (event.key === 'Tab') {
        const buttons = Array.from(document.querySelectorAll('.ds-win-overlay button'))
        const active = buttons.indexOf(document.activeElement)
        if (buttons.length && (event.shiftKey ? active <= 0 : active === buttons.length - 1)) {
          event.preventDefault()
          buttons[event.shiftKey ? buttons.length - 1 : 0].focus()
        }
      }
    }
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('keydown', onKey); previousFocus?.focus?.() }
  }, [reward, onClose])

  if (!reward) return null
  const available = Number(status?.available) > 0
  const maximum = Number(status?.used) >= 6
  const amountKey = reward.type === 'coin' ? 'dailySpin.coins'
    : Number(reward.amount) === 1 ? 'dailySpin.voucher' : 'dailySpin.vouchers'
  const action = available ? onAgain : maximum ? onClose : onRead
  return createPortal(
    <div className="ds-overlay ds-win-overlay" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose()
    }}>
      <div className="ds-modal-wrap">
        <section role="dialog" aria-modal="true" aria-labelledby="ds-win-title" className="ds-modal">
          <img className="ds-reward-icon" src={icons[reward.type]} alt="" />
          <h2 id="ds-win-title">{t('dailySpin.congratulations')}</h2>
          <strong className="ds-amount">+{t(amountKey, { count: Number(reward.amount) })}</strong>
          <p>{t('dailySpin.added')}</p>
          <p>{available ? t('dailySpin.remaining', { count: status.available })
            : maximum ? t('dailySpin.completed') : t('dailySpin.noAvailable')}</p>
          <button type="button" className="ds-button" ref={buttonRef} onClick={action}>
            {t(available ? 'dailySpin.again' : maximum ? 'dailySpin.done' : 'dailySpin.read')}
          </button>
        </section>
        <button className="ds-close flex items-center justify-center" type="button"
          aria-label={t('dailySpin.close')} onClick={onClose}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
        </button>
      </div>
    </div>, document.body,
  )
}
