import {createContext,useCallback,useContext,useEffect,useMemo,useRef,useState} from 'react'
import {createSellerApi,sellerId} from '../services/sellerApi.js'
const SellerContext=createContext(null)
const EMPTY={status:'disabled',store:null,bookCount:null,bookLimit:null,categoryLimit:null,error:null}
// Mount once with a verified reader account ID from the existing auth provider.
// One overview request per account/provider; no polling, global cache or new auth.
export function SellerStoreProvider({enabled=false,readerId=null,request,children}){
 const api=useMemo(()=>typeof request==='function'?createSellerApi(request):null,[request])
 let account=null;try{if(readerId!==null)account=sellerId(readerId)}catch{}
 const available=enabled===true&&!!api&&!!account
 const [entry,setEntry]=useState({account:null,api:null,value:EMPTY})
 const pending=useRef(null)
 const refresh=useCallback(async()=>{
  if(!available)return null
  pending.current?.abort();const controller=new AbortController();pending.current=controller
  setEntry({account,api,value:{...EMPTY,status:'loading'}})
  try{const result=await api.overview(controller.signal);if(controller.signal.aborted)return null
   if(!result||!Object.hasOwn(result,'store'))throw new Error('SELLER_INVALID_DATABASE_RESPONSE')
   setEntry({account,api,value:{...EMPTY,...result,status:'ready',error:null}});return result
  }catch(e){if(!controller.signal.aborted)setEntry({account,api,value:{...EMPTY,status:'error',error:e?.code||'SELLER_OPERATION_FAILED'}});return null}
  finally{if(pending.current===controller)pending.current=null}
 },[available,account,api])
 useEffect(()=>{if(available)void refresh();return ()=>{pending.current?.abort();pending.current=null}},[available,refresh])
 const value=available&&entry.account===account&&entry.api===api?entry.value:available?{...EMPTY,status:'loading'}:EMPTY
 const context=useMemo(()=>({...value,enabled:available,accountId:available?account:null,api:available?api:null,refresh}),[value,available,account,api,refresh])
 return <SellerContext.Provider value={context}>{children}</SellerContext.Provider>
}
export function useSellerStore(){return useContext(SellerContext)}
