// Display budget for uncertain results only; never limits verified spelling rules.
// Pure on-device policy. Never changes the original manuscript or auto-corrects.
export const GUESS_LIMITS=Object.freeze({groupsPerLanguage:5,positionsPerGroup:2});
const explicitSpelling=new Set(['admin-correction','admin-english-spelling']);
const explicitGrammar=new Set(['admin-grammar-literal','admin-english-grammar']);
export function isSpeculativeIssue(issue){
  if(explicitSpelling.has(issue.ruleId)||explicitGrammar.has(issue.ruleId))return false;
  return issue.kind==='possible'||(issue.ruleId==='harper-spelling'&&issue.suggestions.length!==1);
}
export function scanPriority(issue){
  if(explicitSpelling.has(issue.ruleId))return issue.confidence==='safe'?8:7;
  if(explicitGrammar.has(issue.ruleId))return 6;
  if(isSpeculativeIssue(issue))return issue.ruleId==='learned-spelling-pattern'?2:1;
  return issue.confidence==='safe'?5:issue.kind==='spelling'?4:3;
}
export function limitSpeculativeIssues(issues,{unknown=true}={}){
  const groups=new Map();
  return issues.filter(issue=>{
    if(!isSpeculativeIssue(issue))return true;
    if(!unknown||!issue.suggestions.some(Boolean))return false;
    let languageGroups=groups.get(issue.language);
    if(!languageGroups){languageGroups=new Map();groups.set(issue.language,languageGroups);}
    const key=issue.original.normalize('NFC');
    const word=issue.language==='en'?key.toLowerCase():key;
    if(!languageGroups.has(word)&&languageGroups.size>=GUESS_LIMITS.groupsPerLanguage)return false;
    const count=languageGroups.get(word)||0;
    if(count>=GUESS_LIMITS.positionsPerGroup)return false;
    languageGroups.set(word,count+1);return true;
  });
}
