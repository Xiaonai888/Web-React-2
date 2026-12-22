import { markSeen } from './seenList.js';
// Local exposure only: no network, no view increments. Dispose on unmount.
export function observeExposure(element, { scope, storyId, exposureId, onExposure } = {}) {
 if (!element || !scope || !storyId || !exposureId || typeof IntersectionObserver === 'undefined') return () => {};
 let timer, done = false, visible = false;
 const cancel = () => { clearTimeout(timer); timer = undefined; };
 const update = () => {
  cancel(); if (done || !visible || document.visibilityState !== 'visible') return;
  timer = setTimeout(() => {
   if (done || !visible || document.visibilityState !== 'visible') return;
   done = true; markSeen(scope, storyId, exposureId); observer.disconnect();
   document.removeEventListener('visibilitychange', update); onExposure?.({ storyId, exposureId });
  }, 1000);
 };
 const observer = new IntersectionObserver(entries => { const e = entries[entries.length - 1]; visible = Boolean(e?.isIntersecting && e.intersectionRatio >= .5); update(); }, { threshold: [.5] });
 document.addEventListener('visibilitychange', update); observer.observe(element);
 return () => { done = true; cancel(); observer.disconnect(); document.removeEventListener('visibilitychange', update); };
}
