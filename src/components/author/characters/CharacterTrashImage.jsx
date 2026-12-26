import {useEffect,useState} from 'react'
import {fetchCharacterImageBlob,validCharacterMedia} from '../../../utils/characterPrivateImage'
export default function CharacterTrashImage({media,token,onRefresh}) {
 const [result,setResult]=useState(null),url=media?.url,expires=media?.expires_in
 useEffect(()=>{const c=new AbortController();let src; if(!url)return; const grant={url,expires_in:expires}; if(!validCharacterMedia(grant,'profile')){setResult({url,token,error:true});return} fetchCharacterImageBlob(grant,{token,signal:c.signal}).then(blob=>{if(!c.signal.aborted){src=URL.createObjectURL(blob);setResult({url,token,src})}}).catch(()=>{if(!c.signal.aborted)setResult({url,token,error:true})});return()=>{c.abort();if(src)URL.revokeObjectURL(src)}},[url,expires,token])
 const current=result?.url===url&&result?.token===token?result:null
 return <div className="aspect-square w-20 shrink-0 overflow-hidden rounded-lg bg-purple-50">{current?.src?<img src={current.src} alt="" className="h-full w-full object-cover"/>:current?.error?<button type="button" onClick={onRefresh} className="h-full w-full text-xs">Retry image</button>:<span className="text-xs text-gray-500">{url?'Loading…':'No image'}</span>}</div>
}
