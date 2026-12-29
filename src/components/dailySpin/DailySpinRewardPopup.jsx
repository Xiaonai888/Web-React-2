import React,{useEffect,useRef} from 'react';
import {createPortal} from 'react-dom';
import {icons,rewardLabel} from './rewards';
export default function DailySpinRewardPopup({reward,status,onClose,onAgain,onRead}){
 const ref=useRef(null);
 useEffect(()=>{if(!reward)return;const old=document.activeElement;ref.current?.focus();const handler=e=>{if(e.key==='Escape')onClose();};document.addEventListener('keydown',handler);return()=>{document.removeEventListener('keydown',handler);old?.focus?.();};},[reward,onClose]);
 if(!reward)return null;
 const available=status.available>0, max=status.used>=6;
 return createPortal(<div className="ds-overlay" onClick={onClose}><div className="ds-modal-wrap" onClick={e=>e.stopPropagation()}><section role="dialog" aria-modal="true" aria-labelledby="ds-win" className="ds-modal"><img className="ds-reward-icon" src={icons[reward.type]} alt=""/><h2 id="ds-win">Congratulations!</h2><strong className="ds-amount">+{rewardLabel(reward)}</strong><p>Your reward has been added to your wallet.</p><p>{available?`${status.available} spins remaining today`:max?"You've completed all 6 spins today.":'No spins available right now.'}</p><button ref={ref} className="ds-button" onClick={available?onAgain:max?onClose:onRead}>{available?'Spin Again':max?'Done':'Continue Reading'}</button></section><button className="ds-close" aria-label="Close" onClick={onClose}>×</button></div></div>,document.body);
}
