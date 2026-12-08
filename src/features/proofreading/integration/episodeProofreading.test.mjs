import {createEpisodeScanScheduler,automaticScanDelay,enabledForScan} from './episodeScanScheduler.js';
import {createEpisodeProofreadingController} from './episodeProofreadingController.js';
const eq=(a,b)=>{if(a!==b)throw Error(`Expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);};
const settings=(mode='manual')=>({languages:{km:false,en:true},spelling:true,grammar:true,unknown:true,style:'none',mode});
function timers(){let id=0;const pending=new Map();return {setTimer(fn){pending.set(++id,fn);return id;},clearTimer(id){pending.delete(id);},flush(){for(const [id,fn] of [...pending]){pending.delete(id);fn();}},count:()=>pending.size};}
function fakeLocal(mode='manual'){
  let config=settings(mode),calls=0,disposed=false;const pending=[];
  return {getSettings:()=>config,updateSettings(next){config=next;return {value:next,persisted:true};},getPersonalDictionary:()=>({}),addWord:()=>({}),cancel(){},dispose:async()=>{disposed=true;},calls:()=>calls,pending,disposed:()=>disposed,scan({text}){calls++;return new Promise(resolve=>pending.push({text,resolve}));}};
}
function response(text){const start=text.indexOf('teh');return {status:'ok',engines:{en:{status:'ok',version:'fixture'}},issues:start<0?[]:[{id:`en:${start}:${start+3}`,language:'en',kind:'spelling',confidence:'safe',start,end:start+3,original:'teh',suggestions:['the'],ruleId:'fixture'}]};}
const tick=(ms=0)=>new Promise(r=>setTimeout(r,ms));
export async function runEpisodeBrowserTests(doc=document){
  const results=[],root=doc.createElement('div');root.contentEditable='true';doc.body.append(root);const win=doc.defaultView;
  async function test(name,fn){try{await fn();results.push({name,ok:true});}catch(e){results.push({name,ok:false,error:String(e)});}}
  async function withController(mode,fn){root.textContent='teh story';const local=fakeLocal(mode);let commits=0;const controller=createEpisodeProofreadingController({root,accountId:'test',episodeId:'ep-1',localScanner:local,onCommit:()=>commits++});try{await fn(controller,local,()=>commits);}finally{controller.dispose();}}
  function finish(local){const p=local.pending.shift();if(!p)throw Error('No pending scan');p.resolve(response(p.text));}
  try{
    await test('manual mode does not auto scan; replace and undo commit once',()=>withController('manual',async(c,l,commits)=>{await tick(180);eq(l.calls(),0);const p=c.scan();finish(l);eq((await p).status,'ok');eq(c.getState().review.issues.length,1);c.suggestions.selectSafe();c.suggestions.replaceSelected();eq(root.textContent,'the story');eq(commits(),1);await tick();eq(c.getState().review.canUndo,true);c.suggestions.undo();eq(root.textContent,'teh story');eq(commits(),2);await tick(180);eq(l.calls(),1);}));
    await test('input during scan discards stale response',()=>withController('manual',async(c,l)=>{const p=c.scan();root.textContent='new story';root.dispatchEvent(new win.Event('input'));finish(l);eq((await p).status,'stale');eq(c.getState().review.issues.length,0);}));
    await test('episode automatic scan runs once, edits invalidate without live scan',()=>withController('episode',async(c,l)=>{await tick(220);eq(l.calls(),1);finish(l);await tick();eq(c.getState().status,'ok');root.textContent='new story';root.dispatchEvent(new win.Event('input'));await tick(220);eq(l.calls(),1);eq(c.getState().status,'stale');}));
    await test('live mode debounces input and waits for composition end',()=>withController('live',async(c,l)=>{await tick(200);finish(l);await tick();root.dispatchEvent(new win.Event('compositionstart'));root.textContent='teh new';root.dispatchEvent(new win.Event('input'));await tick(1100);eq(l.calls(),1);root.dispatchEvent(new win.Event('compositionend'));await tick(250);root.textContent='teh newer';root.dispatchEvent(new win.Event('input'));await tick(400);eq(l.calls(),1);await tick(850);eq(l.calls(),2);finish(l);await tick();eq(c.getState().status,'ok');}));
    await test('disable languages clears result and cancels pending scan',()=>withController('manual',async(c,l)=>{const p=c.scan();c.settingsController.updateSettings({...settings(),languages:{km:false,en:false}});finish(l);eq((await p).status,'stale');eq(c.getState().status,'disabled');eq(c.getState().review.issues.length,0);eq((await c.scan()).status,'disabled');}));
    await test('style-only settings preserve result and selection',()=>withController('manual',async(c,l)=>{const p=c.scan();finish(l);await p;c.suggestions.selectSafe();c.settingsController.updateSettings({...settings(),style:'straight'});eq(c.getState().review.selectedCount,1);eq(l.calls(),1);}));
    await test('dispose suppresses late results; injected scanner ownership preserved',()=>withController('manual',async(c,l)=>{const p=c.scan();c.dispose();finish(l);eq((await p).status,'stale');eq(l.disposed(),false);}));
    await test('partial results displayed without pretending success',()=>withController('manual',async(c,l)=>{const p=c.scan();const job=l.pending.shift();job.resolve({...response(job.text),status:'partial',truncated:true});eq((await p).status,'partial');eq(c.getState().review.issues.length,1);eq(c.getState().truncated,true);}));
  }finally{root.remove();}return results;
}
if(typeof document==='undefined'){
  const {test}=await import('node:test');
  test('scheduler coalesces pending work and supports cancellation',()=>{const clock=timers(),runs=[],s=createEpisodeScanScheduler(r=>runs.push(r),clock);s.schedule('first');s.schedule('second');eq(clock.count(),1);clock.flush();eq(runs.join(','),'second');s.schedule('third');s.cancel();clock.flush();eq(runs.length,1);s.dispose();eq(s.schedule('last'),false);});
  test('automatic scan mode policy',()=>{eq(automaticScanDelay(settings('episode'),'mount'),120);eq(automaticScanDelay(settings('episode'),'input'),null);eq(automaticScanDelay(settings('live'),'input'),1000);eq(automaticScanDelay(settings('manual'),'mount'),null);eq(automaticScanDelay(settings('manual'),'replace'),null);eq(enabledForScan({...settings(),languages:{}}),false);eq(enabledForScan({...settings(),spelling:false,grammar:false,unknown:false}),false);});
}
