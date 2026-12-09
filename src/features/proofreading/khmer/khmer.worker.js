import { loadKhmerScanner } from './khmerScanner.js';
// No network inside scan(). Initial dynamic imports are Vite-bundled local assets.
export function createKhmerWorkerHandler({load=loadKhmerScanner,post}) {
  let loading;
  const scanner=()=>{
    if(!loading) loading=Promise.resolve().then(load).catch(e=>{loading=undefined;throw e;});
    return loading;
  };
  return async message=>{
    const {id,type,text,options}=message||{};
    if(!Number.isSafeInteger(id)||id<1) return;
    try {
      if(type!=='init'&&type!=='scan') throw new Error('Unknown Khmer worker request');
      const engine=await scanner();
      if(type==='init') post({id,ok:true,result:{version:engine.version,wordCount:engine.wordCount}});
      else post({id,ok:true,result:engine.scan(text,options)});
    } catch(error) {post({id,ok:false,error:String(error?.message||error).slice(0,500)});}
  };
}
if(typeof DedicatedWorkerGlobalScope!=='undefined'&&typeof self!=='undefined'&&self instanceof DedicatedWorkerGlobalScope) {
  const handler=createKhmerWorkerHandler({post:message=>self.postMessage(message)});
  self.addEventListener('message',event=>{
    // Dedicated Worker.postMessage uses a private message port; origin can be empty.
    if(event.origin!==''&&event.origin!==self.location.origin) return;
    if(!event.isTrusted || event.source!==null) return;
    void handler(event.data);
  });
}
