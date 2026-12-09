import {buildGroupReplacement} from './dictionaryReviewGroups.js';
import {captureEditorText,rangeForOffsets} from './editorTextMap.js';
import {createEditorCorrections} from './editorCorrections.js';
import {createReviewSession} from './reviewSession.js';

// Parent owns editor history, save state, scan scheduling and the highlight controller.
// onCommit must synchronously notify the existing editor state/history ONCE per batch.
export function createEditorSuggestionController({root,highlights,localScanner,onCommit,onChange=()=>{},onRescan=()=>{}}={}){
  if(!root||!highlights||typeof onCommit!=='function')throw Error('Editor, highlights and commit callback required');
  const corrections=createEditorCorrections(root);let session=null,ticket=null,scanResult=null,disposed=false;
  function ensure(){if(disposed)throw Error('Suggestion controller disposed');}
  function current(){if(!session||disposed||highlights.isComposing()||captureEditorText(root).text!==session.text)return false;const expected=session.getState().issues,actual=highlights.getReviewIssues();return expected.length===actual.length&&expected.every((x,i)=>{const y=actual[i];return x.id===y.id&&x.original===y.original&&x.start===y.start&&x.end===y.end&&x.kind===y.kind&&x.language===y.language&&x.confidence===y.confidence&&JSON.stringify(x.suggestions)===JSON.stringify(y.suggestions);});}
  function getState(){const review=current()?session.getState():{issues:[],activeId:null,selectedCount:0,ignoredCount:0};return {...review,canUndo:!disposed&&corrections.canUndo()&&!highlights.isComposing()};}
  function notify(){onChange(getState());}
  function requireSession(){ensure();if(!current())throw Error('Episode or settings changed; scan again');return session;}
  function clear(){session=null;ticket=null;scanResult=null;}
  function open(nextTicket,result){ensure();clear();const presented=highlights.present(nextTicket,result);if(presented.status==='ok'||presented.status==='unavailable'){const issues=highlights.getReviewIssues();if(issues.length){ticket=nextTicket;scanResult=result;session=createReviewSession({text:ticket.snapshot.text,issues});}}notify();return presented;}
  function act(method,...args){const s=requireSession();const value=s[method](...args);notify();return value;}
  function ignore(method,id){const s=requireSession();s[method](id);const presented=highlights.present(ticket,{...scanResult,issues:s.getState().issues});if(presented.status==='stale')clear();notify();}
  function locate(id){const x=requireSession().getIssue(id);const range=rangeForOffsets(captureEditorText(root),x.start,x.end,x.original);if(!range)throw Error('Suggestion no longer matches editor');return range;}
  function commit(result,kind,beforeHtml){if(result.changed){clear();highlights.invalidate(kind);try{onCommit({kind,...result,beforeHtml,html:root.innerHTML});}finally{notify();onRescan(kind);}}return result;}
  function apply(selections){const s=requireSession();const beforeHtml=root.innerHTML;return commit(corrections.apply({scannedText:s.text,issues:s.getState().issues,selections}),'replace',beforeHtml);}
  function replaceGroup(request){const s=requireSession();const plan=buildGroupReplacement(s.getState().issues,request);const beforeHtml=root.innerHTML;return commit(corrections.apply({scannedText:s.text,...plan}),'replace',beforeHtml);}
  function personal(id,method){const x=requireSession().getIssue(id);if(x.kind==='grammar')throw Error('Grammar phrases cannot be saved as personal words');if(typeof localScanner?.[method]!=='function')throw Error('Personal dictionary unavailable');const result=localScanner[method](x.language,x.original);clear();highlights.invalidate('personal');notify();onRescan('personal');return result;}
  return Object.freeze({open,getState,choose:(...a)=>act('choose',...a),toggle:(...a)=>act('toggle',...a),focus:(...a)=>act('focus',...a),move:d=>act('move',d),locate,selectSafe:()=>act('selectSafe'),clearSelection:()=>act('clearSelection'),ignoreOnce:id=>ignore('ignoreOnce',id),ignoreAll:id=>ignore('ignoreAll',id),addWord:id=>personal(id,'addWord'),ignoreWord:id=>personal(id,'ignoreWord'),replaceCurrent:id=>apply(requireSession().currentSelection(id)),replaceSelected:()=>apply(requireSession().selections()),replaceGroup,undo(){ensure();if(highlights.isComposing())throw Error('Finish typing before undo');const beforeHtml=root.innerHTML;return commit(corrections.undo(),'undo',beforeHtml);},invalidate(){clear();notify();},dispose(){disposed=true;clear();corrections.clearUndo();}});
}
