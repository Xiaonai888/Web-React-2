import {candidateWord,BATCH_LIMIT} from './learningCandidates.js';
export const LEARNING_INTERVAL_MS=24*60*60*1000;
// Pure policy only. Future transport must use server authentication, idempotency,
// and an atomic server-side daily quota. This file cannot make network requests.
export function learningAttemptDue({enabled=false,lastAttempt=null,now=Date.now()}={}){
  if(enabled!==true||!Number.isSafeInteger(now)||now<0)return false;
  if(lastAttempt===null)return true;
  return Number.isSafeInteger(lastAttempt)&&lastAttempt>=0&&lastAttempt<=now&&now-lastAttempt>=LEARNING_INTERVAL_MS;
}
export function buildLearningBatch(rows,{enabled=false,lastAttempt=null,now=Date.now(),randomUUID=()=>globalThis.crypto.randomUUID()}={}){
  if(!learningAttemptDue({enabled,lastAttempt,now})||!Array.isArray(rows))return null;
  const words=[],seen=new Set();
  for(const item of rows.slice(0,300)){
    const word=candidateWord(item?.language,item?.word);if(!word)continue;
    const k=`${item.language}:${word}`;if(seen.has(k))continue;
    seen.add(k);words.push({language:item.language,word});if(words.length>=BATCH_LIMIT)break;
  }
  if(!words.length)return null;
  const batchId=randomUUID();if(typeof batchId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(batchId))throw Error('Invalid batch ID');
  return {schema:1,batchId,words};
}
