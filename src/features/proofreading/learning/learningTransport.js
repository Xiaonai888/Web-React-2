import {candidateWord,BATCH_LIMIT} from './learningCandidates.js';
const BATCH_PATH='/functions/v1/shadow-dictionary-learning-submit';
const validId=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
// Deliberately requires an injected authenticated learning token. Never use
// an anonymous key as user identity; the server must verify the token itself.
export function createLearningTransport({origin,key,getToken,fetcher=globalThis.fetch}={}){
  const url=new URL(origin);
  if(url.protocol!=='https:'||url.username||url.password||url.pathname!=='/'||url.search||url.hash)throw Error('Invalid Supabase project origin');
  if(typeof key!=='string'||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key))throw Error('Public Supabase publishable key required');
  if(typeof getToken!=='function'||typeof fetcher!=='function')throw Error('Learning authorization required');
  return async function sendBatch(batch,{signal}={}){
    if(batch?.schema!==1||!validId(batch.batchId)||!Array.isArray(batch.words)||batch.words.length<1||batch.words.length>BATCH_LIMIT)throw Error('Invalid learning batch');
    const seen=new Set(), words=batch.words.map(item=>{
      const word=candidateWord(item?.language,item?.word);if(!word)throw Error('Invalid learning word');
      const k=`${item.language}:${word}`;if(seen.has(k))throw Error('Duplicate learning word');seen.add(k);return {language:item.language,word};
    });
    const token=await getToken();
    if(typeof token!=='string'||token.length>8192||!token||/[\s\u0000-\u001f\u007f]/u.test(token)||token===key||/^sb_(secret|publishable)_/.test(token))throw Error('Authenticated learning token required');
    if(signal?.aborted)throw Error('Learning cancelled');
    const timeout=AbortSignal.timeout(15000);
    const response=await fetcher(url.origin+BATCH_PATH,{method:'POST',headers:{apikey:key,Authorization:`Bearer ${token}`,'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({schema:1,batchId:batch.batchId,words}),credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store',signal:signal?AbortSignal.any([signal,timeout]):timeout});
    if(!response.ok){await response.body?.cancel?.().catch(()=>{});throw Error('Learning submission unavailable');}
    // Bound response before parsing. A receipt contains no manuscript or words.
    const reader=response.body?.getReader();if(!reader)throw Error('Learning receipt unavailable');
    let total=0;const chunks=[];
    try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>2048)throw Error('Learning receipt too large');chunks.push(value);}}finally{await reader.cancel().catch(()=>{});}
    const bytes=new Uint8Array(total);let offset=0;for(const part of chunks){bytes.set(part,offset);offset+=part.length;}
    const receipt=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
    if(!receipt||Object.keys(receipt).length!==3||receipt.schema!==1||receipt.batchId!==batch.batchId||receipt.status!=='accepted')throw Error('Learning receipt invalid');
    return receipt;
  };
}
