// Local rule pack validation. Literal rules only: no executable code or regex from Admin.
export const MAX_TEXT_LENGTH = 250000;
export const MAX_ISSUES = 1000;
const KH_WORD = /^[\u1780-\u17D3\u17D7\u17DD\u200C\u200D]+$/u;
const KH_LETTER = /[\u1780-\u17B3]/u;
const isWord = w => KH_WORD.test(w) && KH_LETTER.test(w);
const KH_CHAR = /[\u1780-\u17D3\u17D7\u17DD]/u;
const BOUNDARY = /[\p{L}\p{M}\p{N}\u17D7\u200C\u200D]/u;
const validText = (s, max) => typeof s === 'string' && s.trim() === s && s.length > 0 && s.length <= max && !/[\u0000-\u001f\u007f]/u.test(s);
function list(value, limit, label) {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > limit) throw new Error(`Invalid ${label}`);
  return value;
}
export function prepareKhmerOptions(options = {}) {
  if (!options || typeof options !== 'object' || Array.isArray(options)) throw new Error('Invalid Khmer options');
  const allowedWords = new Set();
  for (const w of list(options.allowedWords, 20000, 'allowed words')) {
    if (!validText(w, 128) || !isWord(w)) throw new Error('Invalid allowed word');
    allowedWords.add(w.normalize('NFC'));
  }
  const corrections = new Map();
  for (const r of list(options.corrections, 20000, 'corrections')) {
    if (!validText(r?.wrong, 128) || !validText(r?.correct, 128) || !isWord(r.wrong) || !isWord(r.correct) || r.wrong.normalize('NFC') === r.correct.normalize('NFC')) throw new Error('Invalid spelling correction');
    const wrong = r.wrong.normalize('NFC'), correct = r.correct.normalize('NFC');
    if (corrections.has(wrong) && corrections.get(wrong).correct !== correct) throw new Error(`Conflicting correction: ${wrong}`);
    const old = corrections.get(wrong);
    corrections.set(wrong, {wrong, correct, safe: r.safe === true && (!old || old.safe)});
  }
  // An approved target must be final, not another incorrect entry. Reject
  // chains/cycles rather than offering alternating or cascading replacements.
  for (const r of corrections.values()) if (corrections.has(r.correct)) throw Error(`Correction target is also marked wrong: ${r.correct}`);
  const grammarRules = new Map();
  for (const r of list(options.grammarRules, 2000, 'grammar rules')) {
    if (!validText(r?.wrong, 256) || !validText(r?.correct, 256) || !KH_CHAR.test(r.wrong) || !KH_CHAR.test(r.correct) || r.wrong === r.correct) throw new Error('Invalid grammar rule');
    if (grammarRules.has(r.wrong) && grammarRules.get(r.wrong).correct !== r.correct) throw new Error(`Conflicting grammar rule: ${r.wrong}`);
    grammarRules.set(r.wrong, {wrong:r.wrong, correct:r.correct});
  }
  const maxIssues = options.maxIssues ?? MAX_ISSUES;
  if (!Number.isInteger(maxIssues) || maxIssues < 1 || maxIssues > MAX_ISSUES) throw new Error('Invalid issue limit');
  return {spelling:options.spelling !== false, grammar:options.grammar !== false, unknown:options.unknown !== false, allowedWords:[...allowedWords], corrections:[...corrections.values()], grammarRules:[...grammarRules.values()], maxIssues};
}
// Explicit phrase rules: match only literal, complete spans, never a substring of a Khmer run.
// This conservative V1 intentionally misses some unspaced phrases rather than guessing a boundary.
export function scanKhmerPhrases(text, rules, limit) {
  const groups = new Map();
  for (const rule of rules) {
    const first = rule.wrong[0];
    if (!groups.has(first)) groups.set(first, []);
    groups.get(first).push(rule);
  }
  const issues=[];
  for (let start=0;start<text.length;start++) {
    const candidates=groups.get(text[start]);
    if (!candidates || (start>0 && BOUNDARY.test(text[start-1]))) continue;
    for (const r of candidates) {
      if (!text.startsWith(r.wrong,start)) continue;
      const end=start+r.wrong.length;
      if (end<text.length && BOUNDARY.test(text[end])) continue;
      if (issues.length>=limit) return {issues,truncated:true};
      issues.push({language:'km',start,end,original:r.wrong,kind:'grammar',suggestions:[r.correct],ruleId:'admin-grammar-literal',confidence:'review'});
    }
  }
  return {issues,truncated:false};
}
