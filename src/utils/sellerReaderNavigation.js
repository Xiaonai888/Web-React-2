import {sellerId} from '../services/sellerApi.js'
import {sellerReturnPath,sellerReturnState,sellerStoreViewState,readSellerStoreView,sellerReaderPath} from './sellerNavigation.js'

// Navigation metadata only. This cannot establish an affiliate attribution,
// authorize reading or change payment eligibility. The server owns all three.
export function sellerReaderContext(state,storyId){
  if(!sellerReturnPath(state,storyId))return null
  const {slug}=state.sellerReturn
  try{return {...sellerReturnState(slug,storyId),...sellerStoreViewState(slug,readSellerStoreView(state,slug))}}
  catch{return null}
}
export function sellerReaderBack(state,storyId){
  const context=sellerReaderContext(state,storyId)
  if(!context)return null
  return {path:sellerReturnPath(context,storyId),state:{sellerStoreView:context.sellerStoreView}}
}
export function sellerReaderAuthState(path,state){
  if(typeof path!=='string'||path.length>128)return null
  const match=/^\/story\/([^/]+)\/episode\/([^/]+)$/.exec(path)
  if(!match)return null
  try{
    const storyId=sellerId(match[1]),episodeId=sellerId(match[2])
    const returnTo=sellerReaderPath(storyId,episodeId)
    if(returnTo!==path)return null
    const returnState=sellerReaderContext(state,storyId)
    return returnState?{returnTo,returnState}:null
  }catch{return null}
}
export function readSellerReaderAuthState(state){
  return sellerReaderAuthState(state?.returnTo,state?.returnState)
}
