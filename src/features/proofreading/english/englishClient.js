// Create only when English is enabled. Dispose on disable or leaving the editor.
export function createEnglishClient({workerFactory=()=>new Worker(new URL('./english.worker.js',import.meta.url),{type:'module'}),timeoutMs=60000}={}) {
  let worker=null, nextId=0;
  const pending=new Map();
  function stop(reason='English scan cancelled') {
    const old=worker;worker=null;
    if(old) old.terminate();
    for(const p of pending.values()) {clearTimeout(p.timer);p.reject(new Error(reason));}
    pending.clear();
  }
  function getWorker() {
    if(worker) return worker;
    const current=workerFactory();worker=current;
    current.onmessage=({data})=>{
      if(worker!==current) return;
      const p=pending.get(data?.id);if(!p)return;
      pending.delete(data.id);clearTimeout(p.timer);
      if(data.ok===true)p.resolve(data.result);else p.reject(new Error(data.error||'English worker failed'));
    };
    current.onerror=()=>{if(worker===current)stop('English worker crashed');};
    current.onmessageerror=()=>{if(worker===current)stop('English worker response could not be read');};
    return current;
  }
  function request(type,payload={}) {
    return new Promise((resolve,reject)=>{
      let current;
      try{current=getWorker();}catch(e){reject(e);return;}
      const id=++nextId;
      const timer=setTimeout(()=>stop('English worker timed out'),timeoutMs);
      pending.set(id,{resolve,reject,timer});
      try{current.postMessage({id,type,...payload});}catch(e){pending.delete(id);clearTimeout(timer);reject(e);}
    });
  }
  return Object.freeze({init:()=>request('init'),scan:(text,options)=>request('scan',{text,options}),cancel:()=>stop(),dispose:()=>stop('English worker disposed')});
}
