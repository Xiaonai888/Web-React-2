import { useEffect, useState } from 'react';
import { getStoryLanguageId } from '../../utils/storyLanguage.js';
import { getRecommendationSession, clearRecommendationSessions } from './recommendationSession.js';
// Scope must be a stable account-specific or anonymous browser identifier.
export function useDistributionSelection({scope, storyType='', section='you_might_like', limit=12}) {
 const [language,setLanguage]=useState(getStoryLanguageId);
 const [result,setResult]=useState({key:null,stories:[],loading:true,error:null});
 const key=JSON.stringify([scope,storyType,section,limit,language]);
 useEffect(()=>{
  const change=()=>{clearRecommendationSessions();setLanguage(getStoryLanguageId());};
  window.addEventListener('shadow:story-language-initialized',change);
  return ()=>window.removeEventListener('shadow:story-language-initialized',change);
 },[]);
 useEffect(()=>{
  let active=true;
  if(!scope)return;
  getRecommendationSession({scope,storyType,version:language,sections:[{key:section,limit,eligible:story=>Boolean(story?.id)}]}).then(rows=>{
   if(active)setResult({key,stories:rows[section]||[],loading:false,error:null});
  }).catch(error=>{if(active)setResult({key,stories:[],loading:false,error});});
  return ()=>{active=false;};
 },[key,scope,storyType,section,limit,language]);
 return result.key===key?result:{stories:[],loading:Boolean(scope),error:null};
}
