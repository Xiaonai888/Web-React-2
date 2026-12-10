// Local-only candidates. A flag is not proof of a spelling error.
export const QUEUE_LIMIT = 300;
export const BATCH_LIMIT = 20;
export const QUEUE_TTL_MS = 30 * 86400000;
const km = /^[\u1780-\u17d3\u17d7\u17dd]+$/u;
const en = /^[a-z]{3,64}$/u;
const kmLetter = /[\u1780-\u17b3]/u;
export function candidateWord(language, value) {
  if (typeof value !== 'string' || value !== value.trim()) return null;
  const word = value.normalize('NFC');
  if (language === 'km' && word.length >= 2 && word.length <= 64 && km.test(word) && kmLetter.test(word)) return word;
  // Skip capitalized words, acronyms, digits, punctuation and mixed scripts.
  if (language === 'en' && en.test(word)) return word;
  return null;
}
const key = x => `${x.language}:${x.word}`;
export function collectLearningCandidates(result, {consent = false, allowedWords = {}, corrections = {}} = {}) {
  if (consent !== true || !['ok','partial'].includes(result?.status) || !Array.isArray(result.issues)) return [];
  const blocked = new Set();
  for (const l of ['km','en']) {
    const canonical = w => typeof w === 'string' ? w.normalize('NFC') : '';
    for (const w of [...(allowedWords[l] ?? []), ...(corrections[l] ?? []).flatMap(r => [r.wrong,r.correct])]) {
      const n = canonical(w); if(n) blocked.add(`${l}:${l === 'en' ? n.toLowerCase() : n}`);
    }
  }
  const unique = new Map();
  for (const issue of result.issues.slice(0,1000)) {
    const l = issue?.language;
    if (result.engines?.[l]?.status !== 'ok' || issue.confidence !== 'review') continue;
    const eligible = l === 'km' && issue.kind === 'possible' && issue.ruleId === 'dictionary-similarity' ||
      l === 'en' && issue.kind === 'spelling' && issue.ruleId === 'harper-spelling';
    if (!eligible) continue;
    const word = candidateWord(l,issue.original);
    if (!word) continue;
    const item = {language:l,word};
    if (!blocked.has(key(item))) unique.set(key(item),item);
    if (unique.size >= QUEUE_LIMIT) break;
  }
  return [...unique.values()];
}
export function pruneQueue(rows, now) {
  if (!Number.isSafeInteger(now) || now < 0) throw Error('Invalid time');
  const seen = new Map();
  for (const row of Array.isArray(rows) ? rows.slice(0,QUEUE_LIMIT) : []) {
    const word = candidateWord(row?.language,row?.word);
    if (!word || !Number.isSafeInteger(row.firstSeen) || row.firstSeen < 0 || row.firstSeen > now || now-row.firstSeen >= QUEUE_TTL_MS) continue;
    const item = {language:row.language,word,firstSeen:row.firstSeen};
    const old = seen.get(key(item));
    if (!old || old.firstSeen > item.firstSeen) seen.set(key(item),item);
  }
  return [...seen.values()].sort((a,b)=>a.firstSeen-b.firstSeen || key(a).localeCompare(key(b)));
}
export function mergeQueue(rows, candidates, now) {
  const next = pruneQueue(rows,now), seen = new Set(next.map(key));
  for (const candidate of Array.isArray(candidates) ? candidates.slice(0,QUEUE_LIMIT) : []) {
    if(next.length >= QUEUE_LIMIT) break;
    const word = candidateWord(candidate?.language,candidate?.word);
    if(!word) continue;
    const item = {language:candidate.language,word,firstSeen:now};
    if(!seen.has(key(item))) {seen.add(key(item));next.push(item);}
  }
  return next;
}
export function selectBatch(rows,now) {
  return pruneQueue(rows,now).slice(0,BATCH_LIMIT).map(({language,word})=>({language,word}));
}
