import {captureEditorText,rangeForOffsets} from './editorTextMap.js';
import {createEditorHighlights,filterEditorIssues,highlightNames,supportsEditorHighlights} from './editorHighlights.js';
import {createEditorHighlightController} from './editorHighlightController.js';
const equal=(a,b)=>{if(a!==b)throw Error(`Expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);};
const settings={languages:{km:true,en:true},style:'wave'};
const issue=(original,start,language='en',kind='spelling')=>({id:`${language}:${start}`,original,start,end:start+original.length,language,kind,suggestions:['receive'],confidence:'review'});
export async function runBrowserTests(doc=document){
  const results=[];const root=doc.createElement('div');root.contentEditable='true';doc.body.append(root);
  async function test(name,fn){try{await fn();results.push({name,ok:true});}catch(e){results.push({name,ok:false,error:e.message});}}
  const win=doc.defaultView;
  try{
    await test('paragraph and inline offsets',()=>{root.innerHTML='<p>re<b>cieve</b></p><p>hello<br>world</p>';const s=captureEditorText(root);equal(s.text,'recieve\nhello\nworld');equal(rangeForOffsets(s,0,7,'recieve').toString(),'recieve');equal(rangeForOffsets(s,0,13,s.text.slice(0,13)),null);});
    await test('excluded elements and UTF-16',()=>{root.innerHTML='a<span contenteditable="false">not text</span>ខ្មែរ😀';const s=captureEditorText(root);equal(s.text,'a\nខ្មែរ😀');equal(rangeForOffsets(s,s.text.length-1,s.text.length,s.text.slice(-1)),null);equal(rangeForOffsets(s,2,3,s.text.slice(2,3)),null);});
    await test('stale text node',()=>{root.textContent='recieve';const s=captureEditorText(root);root.firstChild.data='receive';equal(rangeForOffsets(s,0,7,'recieve'),null);});
    await test('real CSS highlights without HTML mutation',()=>{root.innerHTML='re<b>cieve</b>';const html=root.innerHTML;const s=captureEditorText(root),r=createEditorHighlights(root);try{const result=r.render(s,[issue('recieve',0)],settings);equal(result.supported,supportsEditorHighlights(root));equal(result.shown,result.supported?1:0);if(result.supported){const rect=rangeForOffsets(s,0,7,'recieve').getClientRects()[0];equal(r.issueAtPoint(rect.left+rect.width/2,rect.top+rect.height/2).original,'recieve');equal(win.CSS.highlights.has(highlightNames[0]),true);r.render(s,[issue('recieve',0)],{...settings,style:'straight'});equal(win.CSS.highlights.has(highlightNames[0]),false);equal(win.CSS.highlights.has('shadow-proofreading-straight-spelling'),true);r.render(s,[issue('recieve',0)],{...settings,style:'highlight'});equal(win.CSS.highlights.has('shadow-proofreading-highlight-spelling'),true);}r.render(s,[issue('recieve',0)],{...settings,style:'none'});equal(root.innerHTML,html);if(result.supported)equal(highlightNames.some(n=>win.CSS.highlights.has(n)),false);}finally{r.dispose();}});
    await test('controller rejects stale and composing results',()=>{root.textContent='recieve';const c=createEditorHighlightController({root,settings});try{const ticket=c.capture();const result={status:'ok',issues:[issue('recieve',0)]};equal(c.present(ticket,result).status,'ok');equal(c.getReviewIssues().length,1);root.dispatchEvent(new win.Event('compositionstart'));equal(c.capture(),null);equal(c.present(ticket,result).status,'stale');root.dispatchEvent(new win.Event('compositionend'));const next=c.capture();root.textContent='receive';equal(c.present(next,result).status,'stale');equal(c.getReviewIssues().length,0);}finally{c.dispose();}});
    await test('none preserves review and off clears it',()=>{root.textContent='recieve';const c=createEditorHighlightController({root,settings});try{const t=c.capture();c.present(t,{status:'ok',issues:[issue('recieve',0)]});equal(c.setSettings({...settings,style:'none'}).shown,0);equal(c.getReviewIssues().length,1);c.setSettings({});equal(c.getReviewIssues().length,0);equal(c.capture(),null);}finally{c.dispose();}});
    await test('new editor owner is not cleared by old renderer',()=>{root.textContent='recieve';const r1=createEditorHighlights(root),r2=createEditorHighlights(root);const s=captureEditorText(root);try{r1.render(s,[issue('recieve',0)],settings);r2.render(s,[issue('recieve',0)],settings);r1.dispose();if(supportsEditorHighlights(root))equal(win.CSS.highlights.has(highlightNames[0]),true);}finally{r1.dispose();r2.dispose();}});
  }finally{root.remove();}return results;
}
if(typeof document==='undefined'){
  const {test}=await import('node:test');
  test('filters language and issue type independently',()=>{const issues=[issue('recieve',0),issue('ខ្មែរ',8,'km','possible'),issue('She go',14,'en','grammar')];equal(filterEditorIssues(issues,{languages:{en:true},grammar:false}).length,1);equal(filterEditorIssues(issues,{}).length,0);equal(filterEditorIssues(issues,{...settings,style:'none'}).length,3);});
  test('registry names unique and stable',()=>{equal(new Set(highlightNames).size,9);equal(highlightNames.includes('shadow-proofreading-wave-spelling'),true);});
}
