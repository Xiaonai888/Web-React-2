import {candidateWord, QUEUE_TTL_MS, BATCH_LIMIT} from './learningCandidates.js';
import {buildLearningBatch, learningAttemptDue} from './learningBatchPolicy.js';

const wordKey = ({language, word}) => `${language}:${word}`;
const validId = value => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
const validTime = (value, now) => Number.isSafeInteger(value) && value >= 0 && value <= now;
function words(input, max = BATCH_LIMIT) {
  const out = [], seen = new Set();
  for (const item of Array.isArray(input) ? input.slice(0, max) : []) {
    const word = candidateWord(item?.language, item?.word);
    if (!word) continue;
    const clean = {language:item.language, word}, key = wordKey(clean);
    if (!seen.has(key)) { seen.add(key); out.push(clean); }
  }
  return out;
}
export function normalizeDeliveryState(raw, now) {
  if (!Number.isSafeInteger(now) || now < 0) throw Error('Invalid delivery clock');
  const source = raw?.schema === 1 ? raw : {};
  // A clock moving backwards must not make a second attempt eligible.
  const lastAttempt = Number.isSafeInteger(source.lastAttempt) && source.lastAttempt >= 0 ? source.lastAttempt : null;
  const sent = new Map();
  for (const row of Array.isArray(source.sent) ? source.sent.slice(0, 620) : []) {
    const [item] = words([row]);
    if (item && validTime(row.sentAt, now) && now - row.sentAt < QUEUE_TTL_MS) {
      const key = wordKey(item), old = sent.get(key);
      if (!old || row.sentAt > old.sentAt) sent.set(key, {...item, sentAt:row.sentAt});
    }
  }
  let pending = null;
  const p = source.pending;
  if (p?.schema === 1 && validId(p.batchId) && validTime(p.createdAt, now) && now-p.createdAt < QUEUE_TTL_MS && Array.isArray(p.words) && p.words.length <= BATCH_LIMIT) {
    const clean = words(p.words);
    if (clean.length && clean.length === p.words.length) pending = {schema:1,batchId:p.batchId,words:clean,createdAt:p.createdAt};
  }
  return {schema:1,lastAttempt,pending,sent:[...sent.values()]};
}
export function reserveDelivery(raw, candidates, {enabled=false, now, randomUUID}={}) {
  const state = normalizeDeliveryState(raw, now);
  if (!learningAttemptDue({enabled,lastAttempt:state.lastAttempt,now})) return {state,batch:null};
  const blocked = new Set(state.sent.map(wordKey));
  const pending = state.pending;
  // Retry the same ID and payload after an uncertain outcome; the server must deduplicate it.
  const batch = pending ? {schema:1,batchId:pending.batchId,words:pending.words} : buildLearningBatch(words(candidates,300).filter(item=>!blocked.has(wordKey(item))),{enabled,now,lastAttempt:state.lastAttempt,randomUUID});
  if (!batch) return {state,batch:null};
  return {state:{...state,lastAttempt:now,pending:pending??{...batch,createdAt:now}},batch};
}
export function acknowledgeDelivery(raw, receipt, now) {
  const state = normalizeDeliveryState(raw, now), p = state.pending;
  if (!p || receipt?.schema !== 1 || receipt.status !== 'accepted' || receipt.batchId !== p.batchId) return {state,accepted:[]};
  const sent = new Map(state.sent.map(item=>[wordKey(item),item]));
  for (const item of p.words) sent.set(wordKey(item),{...item,sentAt:now});
  return {state:{...state,pending:null,sent:[...sent.values()].sort((a,b)=>b.sentAt-a.sentAt).slice(0,620)},accepted:p.words};
}
export function revokeDelivery(raw, now) {
  const state=normalizeDeliveryState(raw,now);
  return {...state,pending:null,sent:[]};
}
