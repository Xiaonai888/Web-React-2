import {useCallback,useEffect,useRef,useState} from 'react'
import {sellerId} from '../services/sellerApi.js'
import {normalizeStoreView} from '../utils/sellerNavigation.js'
const empty={data:null,items:[],page:0,hasNext:false,loading:true,loadingMore:false,error:null}
function validate(result,slug,page){
 if(!result||result.store?.slug!==slug||!Array.isArray(result.items)||result.items.length>20||result.page!==page||result.pageSize!==20||!Array.isArray(result.categories)||result.categories.length>10||!Number.isInteger(result.bookCount)||result.bookCount<0||result.bookCount>100||typeof result.hasNext!=='boolean')throw new Error('SELLER_INVALID_DATABASE_RESPONSE')
 for(const b of result.items)sellerId(b.storyId)
 return result
}
function append(previous,items){const map=new Map(previous.map(item=>[item.storyId,item]));for(const item of items)map.set(item.storyId,item);if(map.size>100)throw new Error('SELLER_INVALID_DATABASE_RESPONSE');return [...map.values()]}
// Each view is bounded by 100 books. Revalidate from the server on return; no
// private data in localStorage, no independent story cache, no GET writes.
export function useSellerStorefront({api,slug,viewerKey,initialView}){
 const initial=useRef(normalizeStoreView(initialView));const [filter,setFilter]=useState(()=>initial.current)
 const [keyword,setKeyword]=useState(()=>initial.current.keyword),[revision,setRevision]=useState(0)
 const [result,setResult]=useState(empty),session=useRef(null),restorePages=useRef(initial.current.page)
 useEffect(()=>{if(keyword===filter.keyword)return;const timer=setTimeout(()=>{restorePages.current=1;setFilter(v=>({...v,keyword,scrollY:0,page:1}))},300);return()=>clearTimeout(timer)},[keyword,filter.keyword])
 const change=useCallback((key,value)=>{restorePages.current=1;setFilter(v=>({...v,[key]:value,scrollY:0,page:1}))},[])
 const setCategory=useCallback(v=>change('category',v),[change]),setLanguage=useCallback(v=>change('language',v),[change])
 const retry=useCallback(()=>{restorePages.current=1;setRevision(v=>v+1)},[])
 const key=JSON.stringify([slug,viewerKey,filter.category,filter.keyword,filter.language,revision])
 useEffect(()=>{
  const token={controller:new AbortController(),busy:false,key,api};session.current=token
  const valid=()=>session.current===token&&!token.controller.signal.aborted
  setResult({...empty,key,api})
  const pages=restorePages.current;restorePages.current=1
  async function load(){try{
   if(!api)throw new Error('SELLER_NOT_READY')
   let items=[],data,page=0
   for(let n=1;n<=pages;n++){data=validate(await api.storefront(slug,{page:n,category:filter.category,keyword:filter.keyword,language:filter.language},token.controller.signal),slug,n);if(!valid())return;items=append(items,data.items);page=n;if(!data.hasNext)break}
   if(valid())setResult({...empty,key,api,data,items,page,hasNext:data.hasNext&&page<5,loading:false})
  }catch(e){if(valid())setResult({...empty,key,api,loading:false,error:e?.code||e?.message||'SELLER_OPERATION_FAILED'})}}
  void load();return()=>{token.controller.abort();if(session.current===token)session.current=null}
 },[api,key,slug,filter.category,filter.keyword,filter.language])
 const current=result.key===key&&result.api===api?result:empty
 const loadMore=useCallback(async()=>{
  const token=session.current;if(!api||!token||token.key!==key||token.api!==api||token.busy||current.loading||!current.hasNext||current.page>=5)return
  token.busy=true;setResult(v=>({...v,loadingMore:true,error:null}));const valid=()=>session.current===token&&!token.controller.signal.aborted
  try{const page=current.page+1,data=validate(await api.storefront(slug,{page,category:filter.category,keyword:filter.keyword,language:filter.language},token.controller.signal),slug,page);if(!valid())return;const items=append(current.items,data.items);setResult({...empty,key,api,data,items,page,hasNext:data.hasNext&&page<5,loading:false})}
  catch(e){if(valid())setResult(v=>({...v,loadingMore:false,error:e?.code||e?.message||'SELLER_OPERATION_FAILED'}))}finally{token.busy=false}
 },[api,key,current,slug,filter.category,filter.keyword,filter.language])
 return {...current,filter,keyword,setKeyword,setCategory,setLanguage,retry,loadMore,initialScrollY:initial.current.scrollY}
}
