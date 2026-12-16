import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeMangaSourceFile, readMangaSource } from './mangaSourcePreparation.js'
import { inspectMangaDeviceEligibility } from './mangaDeviceFirstPolicy.js'

const jpegBytes = new Uint8Array(64); jpegBytes.set([255,216,255,224])
const pngBytes = new Uint8Array(64); pngBytes.set([137,80,78,71,13,10,26,10])
const webpBytes = new Uint8Array(64); webpBytes.set([82,73,70,70,0,0,0,0,87,69,66,80])
function heic(brand='heic', type='image/heic', name='page.heic') {
  const b = new Uint8Array(64)
  new DataView(b.buffer).setUint32(0, 24)
  b.set([...Buffer.from('ftyp'+brand)],4)
  b.set([...Buffer.from(brand+'mif1')],16)
  return new File([b], name, {type})
}
const jpeg = () => new File([jpegBytes], 'page.jpg', {type:'image/jpeg'})
const decodeFailed = () => Object.assign(new Error('decode failed'), {code:'MANGA_DEVICE_DECODE_FAILED'})

test('standard supported inputs remain byte-identical and are not compressed before cutting', async () => {
  for (const [bytes,type,ext] of [[jpegBytes,'image/jpeg','jpg'],[pngBytes,'image/png','png'],[webpBytes,'image/webp','webp']]) {
    const f = new File([bytes], `page.${ext}`, {type})
    assert.equal(await normalizeMangaSourceFile(f), f)
    const wrong = new File([bytes], 'page.bin', {type:'application/octet-stream'})
    const corrected = await normalizeMangaSourceFile(wrong)
    assert.equal(corrected.type,type)
    assert.deepEqual(new Uint8Array(await corrected.arrayBuffer()),bytes)
  }
})

test('HEIC and HEIF are accepted by the unchanged size and pixel policy; AVIF is rejected', async () => {
  const f = await normalizeMangaSourceFile(heic('heic','','page.HEIC'))
  assert.equal(f.type,'image/heic')
  assert.equal(inspectMangaDeviceEligibility(f,1000,1000).eligible,true)
  assert.equal(inspectMangaDeviceEligibility(f,5000,5000).eligible,false)
  assert.equal((await normalizeMangaSourceFile(heic('mif1','image/heif','page.heif'))).type,'image/heif')
  await assert.rejects(normalizeMangaSourceFile(heic('avif','image/heic')), {code:'DEVICE_INPUT_FORMAT_UNSUPPORTED'})
  await assert.rejects(normalizeMangaSourceFile(new File([new Uint8Array(64)],'bad.jpg',{type:'image/jpeg'})), {code:'DEVICE_INPUT_FORMAT_UNSUPPORTED'})
  await assert.rejects(normalizeMangaSourceFile(new File([new Uint8Array(5*1024*1024+1)],'large.jpg',{type:'image/jpeg'})), {code:'DEVICE_INPUT_SIZE_UNSUPPORTED'})
})

test('native HEIC decoding does not load the converter', async () => {
  const f=heic(), loaded={image:{},url:'mock'}
  const result=await readMangaSource(f, async source=>{assert.equal(source,f);return loaded}, undefined, {loadConverter:()=>assert.fail('must not convert')})
  assert.equal(result.loaded,loaded); assert.equal(result.encodingSource,f)
})

test('only HEIC decode failure uses the existing JPEG compatibility converter once', async () => {
  let reads=0, converts=0; const f=heic()
  const result=await readMangaSource(f, async source=>{reads++;if(reads===1)throw decodeFailed();assert.equal(source.type,'image/jpeg');return {image:{},url:'mock'}},undefined,{loadConverter:async()=>async options=>{converts++;assert.equal(options.blob,f);assert.equal(options.type,'image/jpeg');return new Blob([jpegBytes],{type:'image/jpeg'})}})
  assert.equal(reads,2);assert.equal(converts,1);assert.equal(result.encodingSource.type,'image/jpeg')
})

test('invalid JPEG and timeout do not trigger the HEIC converter', async () => {
  const forbidden={loadConverter:()=>assert.fail('must not convert')}
  await assert.rejects(readMangaSource(jpeg(),async()=>{throw decodeFailed()},undefined,forbidden),{code:'MANGA_DEVICE_DECODE_FAILED'})
  await assert.rejects(readMangaSource(heic(),async()=>{throw Object.assign(new Error('timeout'),{code:'MANGA_DEVICE_DECODE_TIMEOUT'})},undefined,forbidden),{code:'MANGA_DEVICE_DECODE_TIMEOUT'})
})

test('converter rejects mislabeled bytes and aborts without a second decode', async () => {
  await assert.rejects(readMangaSource(heic(),async()=>{throw decodeFailed()},undefined,{loadConverter:async()=>async()=>new Blob([pngBytes],{type:'image/jpeg'})}),{code:'MANGA_DEVICE_HEIC_INTERMEDIATE_INVALID'})
  const controller=new AbortController()
  await assert.rejects(readMangaSource(heic(),async()=>{throw decodeFailed()},controller.signal,{loadConverter:async()=>async()=>{controller.abort();return new Blob([jpegBytes],{type:'image/jpeg'})}}),{name:'AbortError'})
})
