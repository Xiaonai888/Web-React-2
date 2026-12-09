import {loadBundledEnglishEngine} from './englishEngine.js';
export function createEnglishWorkerHandler({load=loadBundledEnglishEngine,post}){
  let loading;
  function engine(){return loading??=(Promise.resolve().then(load).catch(e=>{loading=undefined;throw e;}));}
  return async message=>{const {id,type,text,options}=message||{};if(!Number.isSafeInteger(id)||id<1)return;
    try{if(type!=='init'&&type!=='scan')throw Error('Unknown English worker request');const scanner=await engine();
      post({id,ok:true,result:type==='init'?{version:scanner.version}:await scanner.scan(text,options)});
    }catch(e){post({id,ok:false,error:String(e?.message||e).slice(0,500)});}
  };
}
if(typeof DedicatedWorkerGlobalScope!=='undefined'&&typeof self!=='undefined'&&self instanceof DedicatedWorkerGlobalScope) {
  const handler=createEnglishWorkerHandler({post:m=>self.postMessage(m)});
  self.addEventListener('message',event=>{
    // Dedicated Worker.postMessage uses a private message port; origin can be empty.
    if(event.origin!==''&&event.origin!==self.location.origin) return;
    if(!event.isTrusted || event.source!==null) return;
    void handler(event.data);
  });
}
