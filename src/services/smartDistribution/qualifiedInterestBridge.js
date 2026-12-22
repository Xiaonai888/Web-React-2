import { saveQualifiedInterest } from './profileStore.js';
const accepted=new Set();
// Invoke only after the existing backend confirms a NEW unique qualified read.
export function acceptQualifiedInterest({scope,story,eventId,newlyAccepted}={}){
 if(newlyAccepted!==true||!scope||!story||!eventId)return null;
 const key=JSON.stringify([scope,eventId]);if(accepted.has(key))return null;
 accepted.add(key);if(accepted.size>500)accepted.delete(accepted.values().next().value);
 return saveQualifiedInterest(scope,story);
}
