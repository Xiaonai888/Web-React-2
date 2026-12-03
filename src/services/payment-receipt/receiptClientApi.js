import {API_BASE_URL,getAuthToken} from '../../config/api'
const UUID=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const err=(code,status=0)=>Object.assign(new Error(code),{code,status})
const id=v=>{if(typeof v!=='string'||!UUID.test(v))throw err('RECEIPT_INVALID_ID');return v.toLowerCase()}
export function createReceiptClient({signal,token=getAuthToken()}={}) {
  const guard=()=>{if(!token||getAuthToken()!==token)throw err('RECEIPT_ACCOUNT_CHANGED',401);if(signal?.aborted)throw err('RECEIPT_CANCELLED')}
  async function request(path,body){
    guard()
    const res=await fetch(`${API_BASE_URL}${path}`,{method:body===undefined?'GET':'POST',headers:{Accept:'application/json',Authorization:`Bearer ${token}`,...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal,cache:'no-store',redirect:'error'})
    guard();const data=await res.json().catch(()=>null);guard()
    if(!res.ok||data?.ok!==true)throw err(/^RECEIPT_[A-Z0-9_]+$/.test(data?.code??'')?data.code:'RECEIPT_UNAVAILABLE',res.status)
    return data
  }
  return {
    async campaigns(conversationId,offset=0){const chat=id(conversationId);const result=await request(`/api/payment-receipt-campaigns/${chat}?offset=${offset}`);if(result.conversation_id!==chat||!Array.isArray(result.campaigns)||result.campaigns.length>10||!(result.next_offset===null||result.next_offset===offset+10))throw err('RECEIPT_INVALID_RESPONSE');return {...result,campaigns:result.campaigns.filter(c=>UUID.test(c?.id??'')&&typeof c.title==='string'&&Date.parse(c.close_at)>Date.now())}},
    submission(campaignId){const campaign=id(campaignId);return {begin:body=>request('/api/payment-receipts/begin',{...body,campaignId:campaign}),finish:body=>request('/api/payment-receipts/finish',body)}}
  }
}
