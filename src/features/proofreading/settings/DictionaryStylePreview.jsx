import React from 'react';
import {CHECK_OPTIONS,enabledLanguages} from './dictionarySettingsModel.js';
const SAMPLES={km:{spelling:'ទូរសព្ទ័',grammar:'បានបាន',unknown:'លីណា'},en:{spelling:'recieve',grammar:'She go',unknown:'Lyna'}};
export default function DictionaryStylePreview({settings,t}){
  const languages=enabledLanguages(settings);
  // Sample only; when both languages are off the preview does not enable scanning.
  return <div className="spd-preview">
    <div className="spd-muted">{t.preview}</div>
    {(languages.length?languages:['km','en']).map(l=><div key={l} className="spd-preview-line" lang={l}>
      {CHECK_OPTIONS.map(kind=><span key={kind} className={settings[kind]&&settings.style!=='none'?`spd-mark spd-${kind} spd-${settings.style}`:undefined}>{SAMPLES[l][kind]}</span>)}
    </div>)}
    {settings.style!=='none'&&CHECK_OPTIONS.some(k=>settings[k])&&<div className="spd-preview-legend">{CHECK_OPTIONS.filter(k=>settings[k]).map(k=><span key={k}><i className={`spd-mark spd-${k}`} aria-hidden="true"/>{t[k]}</span>)}</div>}
  </div>;
}
