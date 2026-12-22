// Use the existing authenticated HTTP adapter; no new token storage or fetch layer.
// request({path,method,body,signal,auth}) must preserve session/CSRF and guest cookie.
const ROOT='/api/seller'
const UUID=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i
const RESERVED=new Set(['new','create','admin','settings','search','manage','api','me','null','undefined'])
export function sellerId(value){if(typeof value!=='string'||!UUID.test(value))throw new Error('SELLER_INVALID_ID');return value.toLowerCase()}
export function sellerSlug(value){if(typeof value!=='string')throw new Error('SELLER_INVALID_SLUG');const v=value.trim().toLowerCase();if(!/^[a-z0-9][a-z0-9_-]{2,39}$/.test(v)||RESERVED.has(v))throw new Error('SELLER_INVALID_SLUG');return v}
function page(v=1){if(!Number.isInteger(v)||v<1||v>999999)throw new Error('SELLER_INVALID_PAGE');return v}
function text(v,max){if(typeof v!=='string'||v.includes('\0')||Array.from(v).length>max)throw new Error('SELLER_INVALID_TEXT');return v}
function query(values){const q=new URLSearchParams();for(const [k,v] of Object.entries(values))if(v!==null&&v!==undefined&&v!=='')q.set(k,String(v));return q.size?'?'+q.toString():''}
function store(id){return '/me/store/'+sellerId(id)}
function category(v='all'){return ['all','pdf'].includes(v)?v:sellerId(v)}
function lang(v='all'){if(!['all','km','en','zh','ja','ko','Khmer','English','Chinese','Japanese','Korean'].includes(v))throw new Error('SELLER_INVALID_LANGUAGE');return v}
export function createSellerApi(request){
 if(typeof request!=='function')throw new TypeError('Existing request adapter required')
 const call=async(path,{method='GET',body,signal,auth='required'}={})=>{
  const r=await request({path:ROOT+path,method,body,signal,auth})
  if(r?.ok!==true||!Object.hasOwn(r,'data')){const code=typeof r?.code==='string'&&/^SELLER_[A-Z0-9_]+$/.test(r.code)?r.code:'SELLER_OPERATION_FAILED';
                                             throw Object.assign(
  new Error(code),
  {
    code,
    diagnostic: r?.diagnostic ?? null,
  }
)}return r.data
 }
 const write=(path,method,body,signal,auth)=>call(path,{method,body,signal,auth})
 return Object.freeze({
  overview:signal=>call('/me',{signal}),

notifications:(n=1,signal)=>call(
  '/me/notifications'+query({page:page(n)}),
  {signal}
),

markNotificationRead:(id,signal)=>write(
  '/me/notifications/'+sellerId(id)+'/read',
  'PUT',
  {},
  signal
),
  createStore:(input,signal)=>write('/me/store','POST',{slug:sellerSlug(input.slug),name:text(input.name,50).trim(),bio:text(input.bio??'',250),avatarUrl:input.avatarUrl??null},signal),
  updateStore:(id,input,signal)=>write(store(id),'PUT',{name:text(input.name,50).trim(),bio:text(input.bio,250),avatarUrl:input.avatarUrl??null},signal),
  avatarLibrary:(id,n=1,signal)=>{if(page(n)>12)throw new Error('SELLER_INVALID_PAGE');return call(store(id)+'/avatar-library'+query({page:n}),{signal})},
  listBooks:(id,{page:n=1,categoryId=null}={},signal)=>call(store(id)+'/books'+query({page:page(n),categoryId:categoryId===null?null:sellerId(categoryId)}),{signal}),
  listCategories:(id,signal)=>call(store(id)+'/categories',{signal}),
  searchBooks:(id,{keyword='',language='all'}={},signal)=>call(store(id)+'/search'+query({keyword:text(keyword,120),language:lang(language)}),{signal}),
  saveBook:(id,b,signal)=>write(store(id)+'/books','PUT',{storyId:sellerId(b.storyId),description:text(b.description,2000),storyLength:b.storyLength,displayOrder:b.displayOrder??0,categoryIds:b.categoryIds.map(sellerId)},signal),
  removeBook:(id,storyId,signal)=>write(store(id)+'/books/'+sellerId(storyId),'DELETE',undefined,signal),
  saveCategory:(id,c,signal)=>write(store(id)+'/categories','PUT',{categoryId:c.categoryId==null?null:sellerId(c.categoryId),name:text(c.name,30),displayOrder:c.displayOrder??0},signal),
  removeCategory:(id,c,signal)=>write(store(id)+'/categories/'+sellerId(c),'DELETE',undefined,signal),
  storefront:(slug,{page:n=1,category:c='all',keyword='',language='all'}={},signal)=>call('/stores/'+sellerSlug(slug)+query({page:page(n),category:category(c),keyword:text(keyword,120),language:lang(language)}),{signal,auth:'optional'}),
  bookDetail:(slug,id,signal)=>call('/stores/'+sellerSlug(slug)+'/books/'+sellerId(id),{signal,auth:'optional'}),
  click:(slug,id,signal)=>write('/tracking/click','POST',{slug:sellerSlug(slug),storyId:sellerId(id)},signal,'optional'),
  claim:(id,signal)=>write('/tracking/claim','POST',{storyId:sellerId(id)},signal),
  recordRead:(slug,id,episode,signal)=>write('/tracking/read','POST',{slug:sellerSlug(slug),storyId:sellerId(id),episodeId:sellerId(episode)},signal),
  finance:signal=>call('/me/finance',{signal}),
  history:(n=1,signal)=>call('/me/finance/history'+query({page:page(n)}),{signal}),
 })
}

