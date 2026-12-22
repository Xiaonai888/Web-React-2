// Diagnostic evidence only. Never replays a view count or starts a network request.
const KEY='shadow.view.delivery.v1'
const TTL=86400000
function safeStorage(){try{return globalThis.sessionStorage}catch{return null}}
const UUID=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
export function deliveryScope(token){
 try { const p=JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))); return UUID.test(p.user_id)?p.user_id.toLowerCase():null } catch{return null}
}
function read(storage,now){try{return JSON.parse(storage.getItem(KEY)||'[]').filter(x=>x.at>now-TTL&&x.at<=now).slice(-20)}catch{return []}}
function write(storage,rows){try{storage.setItem(KEY,JSON.stringify(rows.slice(-20)))}catch{}}
export function rememberDelivery(scope,storyId,episodeId,mode,eventId,storage=safeStorage(),now=Date.now()){
 if(![scope,storyId,episodeId,eventId].every(x=>typeof x==='string'&&UUID.test(x))||!['fast','qualified'].includes(mode))return
 const rows=read(storage,now).filter(x=>x.eventId!==eventId);write(storage,[...rows,{scope,storyId,episodeId,mode,eventId,at:now}])
}
export function pendingDelivery(scope,storyId,episodeId,storage=safeStorage(),now=Date.now()){
 if(!scope)return null
 return read(storage,now).find(x=>x.scope===scope&&x.storyId===storyId&&x.episodeId===episodeId)||null
}
export function acknowledgeDelivery(scope,eventId,storage=safeStorage(),now=Date.now()){
 write(storage,read(storage,now).filter(x=>!(x.scope===scope&&x.eventId===eventId)))
}
