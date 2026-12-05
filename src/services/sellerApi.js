import {sellerId,sellerSlug} from '../services/sellerApi.js'
// Existing /store belongs to Reader Store. Isolate Seller URLs under /seller.
export const SELLER_CREATE_PATH='/seller/create'
export const sellerStorePath=slug=>'/seller/store/'+sellerSlug(slug)
export const sellerBookPath=(slug,id)=>sellerStorePath(slug)+'/book/'+sellerId(id)
export const sellerReaderPath=(storyId,episodeId)=>'/story/'+sellerId(storyId)+'/episode/'+sellerId(episodeId)
export const sellerPdfPath=productId=>'/discover/pdf/'+sellerId(productId)
const VERSION=1
export function sellerReturnState(slug,id){return {sellerReturn:{version:VERSION,slug:sellerSlug(slug),storyId:sellerId(id)}}}
// Only accept a structured local context for the same story. Never accept raw URL.
export function sellerReturnPath(state,storyId){try{const c=state?.sellerReturn;if(c?.version!==VERSION||sellerId(c.storyId)!==sellerId(storyId))return null;return sellerBookPath(c.slug,c.storyId)}catch{return null}}
const languages=new Set(['all','km','en','zh','ja','ko','Khmer','English','Chinese','Japanese','Korean'])
export function normalizeStoreView(input={}){
 const raw=input??{};let category='all';try{category=['all','pdf'].includes(raw.category)?raw.category:sellerId(raw.category)}catch{}
 return {category,keyword:typeof raw.keyword==='string'?Array.from(raw.keyword).slice(0,120).join(''):'',language:languages.has(raw.language)?raw.language:'all',page:Number.isInteger(raw.page)?Math.max(1,Math.min(5,raw.page)):1,scrollY:Number.isFinite(raw.scrollY)?Math.max(0,Math.min(1000000,raw.scrollY)):0}
}
// Only store filters + scroll, not books, tokens, identity or attribution. UI must
// reload current eligible books then restore scroll. Use router state on navigation.
export function sellerStoreViewState(slug,view){return {sellerStoreView:{version:VERSION,slug:sellerSlug(slug),...normalizeStoreView(view)}}}
export function readSellerStoreView(state,slug){try{const c=state?.sellerStoreView;if(c?.version!==VERSION||sellerSlug(c.slug)!==sellerSlug(slug))return normalizeStoreView();return normalizeStoreView(c)}catch{return normalizeStoreView()}}
