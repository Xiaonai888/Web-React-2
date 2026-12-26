import test from 'node:test'
import assert from 'node:assert/strict'
import * as moduleApi from 'node:module'
import { characterSaveFailure, characterQueueReport } from '../src/utils/characterSaveDiagnostics.mjs'

const now = 1_800_000_000_000
const base = { id:'private-id', owner:'private-owner', fields:{name:'private-name'}, status:'queued', attempts:2, images:[{file:{},uploadedRef:'https://signed-secret.example/file'}], retryAt:now+3000 }
test('captures the exact Cloudflare stage, status and safe backend code', () => {
  const err = Object.assign(new Error('secret https://example.invalid?token=private'), {stage:'FINALIZE_DATABASE',code:'CHARACTER_MEDIA_REGISTER_FAILED',status:503})
  const failure = characterSaveFailure(err,'UPLOAD_FINALIZE','PROFILE',now)
  assert.deepEqual(failure, {stage:'UPLOAD_FINALIZE',photo:'PROFILE',backendStage:'FINALIZE_DATABASE',code:'CHARACTER_MEDIA_REGISTER_FAILED',status:503,at:now})
  const report = characterQueueReport({...base,lastFailure:failure},{started:true,online:true},now)
  assert.match(report,/Queue: RETRY_BACKOFF/)
  assert.match(report,/Last failure backend stage: FINALIZE_DATABASE/)
  assert.match(report,/Last failure HTTP: 503/)
  assert.doesNotMatch(report,/secret|private-id|private-owner|private-name|https:/)
})
test('old existing IndexedDB rows require no migration and distinguish missing worker', () => {
  const report = characterQueueReport(base,{started:false,online:true},now)
  assert.match(report,/Queue: QUEUE_NOT_RUNNING/)
  assert.match(report,/Last failure: NONE/)
  assert.match(report,/Images ready: 1\/1/)
})
test('distinguishes offline, lease, active upload, and terminal failure', () => {
  assert.match(characterQueueReport(base,{online:false},now),/Queue: DEVICE_OFFLINE/)
  assert.match(characterQueueReport({...base,leaseUntil:now+10000},{started:true},now),/Queue: LEASE_WAIT/)
  const active = characterQueueReport(base,{started:true,activeJob:true,stage:'UPLOAD_PUT',photo:'GALLERY_1'},now)
  assert.match(active,/Queue: PROCESSING/)
  assert.match(active,/Last observed stage: UPLOAD_PUT/)
  assert.match(active,/Last observed image: GALLERY_1/)
  assert.match(characterQueueReport({...base,status:'failed'},{started:false},now),/Queue: FAILED/)
})
test('does not disclose arbitrary error or stored metadata', () => {
  const failure=characterSaveFailure({stage:'https://secret',code:'token.secret',message:'secret',status:900},'https://secret','GALLERY_900',now)
  assert.equal(failure.code,'UNCLASSIFIED_ERROR')
  assert.equal(failure.status,0)
  assert.equal(failure.backendStage,'')
  const forged={stage:'private-name',photo:'private-owner',code:'private-token',backendStage:'https://secret',status:'private',at:Infinity}
  const report=characterQueueReport({...base,lastFailure:forged},{fault:forged},now)
  assert.doesNotMatch(report,/secret|private-|https:/)
})
test('reports queue startup errors even for older pending jobs', () => {
  const fault=characterSaveFailure(new TypeError('private exception'),'QUEUE_START','CHARACTER',now)
  const report=characterQueueReport(base,{started:false,fault},now)
  assert.match(report,/Queue: QUEUE_ERROR/)
  assert.match(report,/Queue fault stage: QUEUE_START/)
  assert.match(report,/Queue fault code: TYPE_ERROR/)
})
test('retains safe code after manual retry resets attempt count', () => {
  const lastFailure=characterSaveFailure({code:'R2_ACCESS_DENIED',status:403},'UPLOAD_PUT','GALLERY_1',now)
  const report=characterQueueReport({...base,lastFailure,attempts:0,retryAt:0},{started:true},now)
  assert.match(report,/Attempts: 0/)
  assert.match(report,/Last failure code: R2_ACCESS_DENIED/)
})

// Exercise the real queue worker without browser IndexedDB, actual accounts, R2 or database.
// Node 22.15+ supplies synchronous module hooks; only this exact source module is mocked.
test('real save worker records upload and save failures and preserves the request ID', {skip:typeof moduleApi.registerHooks !== 'function'}, async () => {
  const queueURL=new URL('../src/utils/authorCharacterSaveQueue.js',import.meta.url).href
  const stubs={
    '../config/api':"export const getAuthToken=()=> 'test-token'",
    './readerActiveAccount':"export const getReaderSessionIdentity=()=>({userId:'test-user'});export const isActiveReaderSession=()=>true",
    './readerAccountSessionManager':"export const subscribeReaderAccountChanges=()=>()=>{}",
    './authorCharacterRules':"export const CHARACTER_FIELDS={name:80};export const CHARACTER_POLICY={galleryLimit:4}",
    './authorCharacterSeoConsent.mjs':"export const consentFields=()=>({})",
    './authorCharacterProfileRelationships.mjs':"export const profileRelationshipDraftFields=()=>({})",
    './authorCharacterMedia':"export const uploadCharacterImage=(...args)=>globalThis.__characterDiagUpload(...args)",
    './uploadQueueDB':"export const requestUploadStoragePersistence=async()=>{}",
    '../services/authorCharacter.service':"export const saveAuthorCharacter=(...args)=>globalThis.__characterDiagSave(...args)",
  }
  const hook=moduleApi.registerHooks({resolve(specifier,context,next){
    if(context.parentURL===queueURL && Object.hasOwn(stubs,specifier))return {url:'data:text/javascript,'+encodeURIComponent(stubs[specifier]),shortCircuit:true}
    return next(specifier,context)
  }})
  try {
    const {runCharacterSaveJob}=await import(queueURL)
    const job={id:'fixed-request-id',target:null,fields:{name:'test'},images:[{file:{},prepared:true}],saveAttempted:false,refreshedMedia:false}
    const progress=[]
    globalThis.__characterDiagUpload=async(_file,_kind,{onProgress})=>{
      onProgress(95,'finalizing')
      throw Object.assign(new Error('secret URL'),{code:'CHARACTER_MEDIA_REGISTER_FAILED',status:503,stage:'FINALIZE_DATABASE'})
    }
    globalThis.__characterDiagSave=async()=>assert.fail('must not save before upload succeeds')
    await assert.rejects(runCharacterSaveJob(job,'test-token',undefined,undefined,(...args)=>progress.push(args)),{code:'CHARACTER_MEDIA_REGISTER_FAILED'})
    assert.equal(job.lastFailure.stage,'UPLOAD_FINALIZE')
    assert.equal(job.lastFailure.backendStage,'FINALIZE_DATABASE')
    assert.equal(job.saveAttempted,false)
    globalThis.__characterDiagUpload=async()=>({ref:'https://character-media.invalid/test'})
    globalThis.__characterDiagSave=async(_payload,options)=>{
      assert.equal(options.requestId,'fixed-request-id')
      throw Object.assign(new Error('private data'),{code:'CHARACTER_SERVICE_ERROR',status:503})
    }
    await assert.rejects(runCharacterSaveJob(job,'test-token'),{code:'CHARACTER_SERVICE_ERROR'})
    assert.equal(job.lastFailure.stage,'SAVE_CHARACTER')
    assert.equal(job.lastFailure.status,503)
    assert.equal(job.saveAttempted,true)
    globalThis.__characterDiagUpload=async()=>assert.fail('must reuse the existing uploaded reference')
    globalThis.__characterDiagSave=async(payload,options)=>{
      assert.equal(options.requestId,'fixed-request-id')
      assert.equal(payload.profile_url,'https://character-media.invalid/test')
      return {id:'saved'}
    }
    assert.deepEqual(await runCharacterSaveJob(job,'test-token'),{id:'saved'})
  } finally {
    hook.deregister()
    delete globalThis.__characterDiagUpload
    delete globalThis.__characterDiagSave
  }
})
