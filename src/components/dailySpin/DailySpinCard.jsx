import React from 'react';
import './dailySpin.css';
export default function DailySpinCard({status,onOpen}){
 if(!status)return null;
 return <section className="ds-task"><span className="ds-task-icon" aria-hidden="true">◉</span><div className="ds-task-body"><strong>Daily Spin</strong><small>Win Coins & Vouchers</small><small>{status.available} available · {status.used}/6 completed</small><progress max={6} value={status.used}/></div><button className="ds-button" onClick={onOpen}>{status.used>=6?'View':'Spin'}</button></section>;
}
