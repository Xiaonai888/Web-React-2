import {useEffect,useRef,useState} from 'react'
import {prepareWorkspaceCover} from './workspaceCoverImage.mjs'
// Mount with a stable account/editor key. onChange writes only a verified cover UUID into the draft.
export default function useWorkspaceCover({api,coverId,onChange,disabled=false}){
  const [blob,setBlob]=useState(null),[url,setUrl]=useState(''),[status,setStatus]=useState('idle'),[error,setError]=useState(''),[pending,setPending]=useState(false)
  const current=useRef(null),candidate=useRef(null),alive=useRef(false),callbacks=useRef({onChange,disabled});callbacks.current={onChange,disabled}
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;current.current?.abort();candidate.current=null}},[])
  useEffect(()=>{if(!blob){setUrl('');return}const objectUrl=URL.createObjectURL(blob);setUrl(objectUrl);return()=>URL.revokeObjectURL(objectUrl)},[blob])
  // Fetch saved cover with a new short-lived grant. No signed URL is persisted.
  useEffect(()=>{if(candidate.current)return;const c=new AbortController();current.current?.abort();current.current=c;setBlob(null);setError('');setStatus(coverId?'loading':'idle');if(!coverId)return()=>c.abort();(async()=>{try{const row=await api.get(coverId,c.signal);if(!row.media)throw new Error('Cover is not ready.');const image=await api.preview(coverId,row.media,c.signal);if(!c.signal.aborted&&alive.current){setBlob(image);setStatus('ready')}}catch(e){if(!c.signal.aborted&&alive.current){setError(e.message);setStatus('error')}}})();return()=>c.abort()},[api,coverId])
  function begin(){current.current?.abort();const c=new AbortController();current.current=c;return c}
  const valid=c=>alive.current&&current.current===c&&!c.signal.aborted
  async function send(item,c){
    try{let result;if(item.attempted){const existing=await api.get(item.id,c.signal).catch(e=>{if(e.status===404)return null;throw e});if(existing?.media)result=existing;else if(existing?.state==='copying')throw new Error('Cover verification is not confirmed. Retry or select a new image.')}
      item.attempted=true;if(!result)result=await api.upload(item.blob,item.id,{signal:c.signal,onStage:s=>{if(valid(c))setStatus(s)}})
      if(!valid(c))return;await callbacks.current.onChange(result.cover_id);if(!valid(c))return;candidate.current=null;setPending(false);setError('');setStatus('ready')
    }catch(e){if(valid(c)){setError(e.message||'Cover upload failed.');setStatus('error');setPending(true)}}
  }
  async function choose(file){if(callbacks.current.disabled||!file)return;const c=begin();candidate.current=null;setPending(true);setError('');setStatus('compressing');try{const image=await prepareWorkspaceCover(file,{signal:c.signal});if(!valid(c))return;const item={blob:image,id:crypto.randomUUID(),attempted:false};candidate.current=item;setBlob(image);await send(item,c)}catch(e){if(valid(c)){setError(e.message);setStatus('error');setPending(false)}}}
  async function retry(){if(callbacks.current.disabled)return;const item=candidate.current;if(!item){if(!coverId)return;const c=begin();setError('');setStatus('loading');try{const row=await api.get(coverId,c.signal);const image=await api.preview(coverId,row.media,c.signal);if(valid(c)){setBlob(image);setStatus('ready')}}catch(e){if(valid(c)){setError(e.message);setStatus('error')}}return}const c=begin();setError('');setPending(true);setStatus('preparing');await send(item,c)}
  async function remove(){if(callbacks.current.disabled)return;const c=begin();try{await callbacks.current.onChange(null);if(valid(c)){candidate.current=null;setBlob(null);setPending(false);setError('');setStatus('idle')}}catch(e){if(valid(c)){setError(e.message);setStatus('error')}}}
  return {url,status,error,pending,choose,retry,remove,busy:['compressing','preparing','uploading','verifying'].includes(status)}
}
