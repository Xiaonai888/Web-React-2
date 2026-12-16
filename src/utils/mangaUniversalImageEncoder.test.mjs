import test from 'node:test'
import assert from 'node:assert/strict'
import { nativeMangaBlob, mangaSourceMayHaveAlpha, mangaFormatCandidates, mangaQualities, supportsMangaFormat } from './mangaImageEncoder.js'
import { prepareMangaDeviceParts } from './mangaDevicePartProcessor.js'

function fixture(type, alpha = false, size = 64) {
  const bytes = new Uint8Array(size)
  if (type === 'image/webp') {
    bytes.set([82,73,70,70],0); bytes.set([87,69,66,80,86,80,56,88],8); bytes[20] = alpha ? 16 : 0
  } else if (type === 'image/jpeg') bytes.set([255,216,255,224])
  else if (type === 'image/png') {
    bytes.set([137,80,78,71,13,10,26,10]); bytes[11]=13; bytes.set([73,72,68,82],12); bytes[24]=8; bytes[25]=alpha?6:2; bytes.set([73,68,65,84],37)
  }
  return new Blob([bytes], {type})
}
const file = (type, alpha = false) => new File([fixture(type,alpha)], 'page', {type})
const exportCanvas = (blob) => ({toBlob(cb) { cb(blob) }})

test('native output must match the requested MIME and real signature', async () => {
  for (const type of ['image/webp','image/jpeg','image/png']) {
    const blob = fixture(type)
    assert.equal(await nativeMangaBlob(exportCanvas(blob),type,0.92),blob)
  }
  await assert.rejects(nativeMangaBlob(exportCanvas(fixture('image/png')),'image/webp',0.82),{code:'MANGA_DEVICE_FORMAT_UNSUPPORTED'})
  await assert.rejects(nativeMangaBlob(exportCanvas(new Blob([new Uint8Array(64)],{type:'image/webp'})),'image/webp',0.82),{code:'MANGA_DEVICE_ENCODE_INVALID'})
  await assert.rejects(nativeMangaBlob(exportCanvas(null),'image/webp',0.82),{code:'MANGA_DEVICE_ENCODE_RESOURCE'})
})

test('opaque input prioritizes JPEG and alpha/unknown input preserves transparency', async () => {
  for (const type of ['image/jpeg','image/png','image/webp']) {
    assert.equal(await mangaSourceMayHaveAlpha(file(type)),false)
    assert.deepEqual(await mangaFormatCandidates(file(type)),['image/webp','image/jpeg','image/png'])
  }
  for (const type of ['image/png','image/webp']) {
    assert.equal(await mangaSourceMayHaveAlpha(file(type,true)),true)
    assert.deepEqual(await mangaFormatCandidates(file(type,true)),['image/webp','image/png'])
  }
  assert.equal(await mangaSourceMayHaveAlpha(new Blob([new Uint8Array(64)],{type:'image/jpeg'})),true)
})

test('quality is bounded and PNG is encoded losslessly once', () => {
  assert.deepEqual(mangaQualities('image/webp',[0.82,0.72]),[0.82,0.72])
  assert.deepEqual(mangaQualities('image/jpeg',[]),[0.92,0.88,0.85])
  assert.deepEqual(mangaQualities('image/png',[]),[null])
})

test('abort stops export before work starts', async () => {
  const controller = new AbortController(); controller.abort()
  await assert.rejects(nativeMangaBlob({toBlob(){assert.fail('must not export')}},'image/webp',0.82,controller.signal),{name:'AbortError'})
})

test('device page processing keeps a single output MIME, splits resource failures and serializes each part', async () => {
  const prevDoc = globalThis.document, prevImage = globalThis.Image
  const calls=[]; let active=0, maxActive=0
  globalThis.Image=class { naturalWidth=400; naturalHeight=4800; set src(value){if(value) queueMicrotask(()=>this.onload?.())} }
  globalThis.document={createElement(){
    const canvas={width:0,height:0,getContext(){return {fillRect(){},drawImage(){},getImageData(){return {data:new Uint8ClampedArray(canvas.width*canvas.height*4).fill(255)}}}},
      toBlob(cb,type){
        const height=canvas.height; calls.push({type,height}); active++; maxActive=Math.max(maxActive,active)
        queueMicrotask(()=>{active--;cb(type==='image/webp'?fixture('image/png'):height>1400?null:fixture(type))})
      }}
    return canvas
  }}
  try {
    const opaque=await prepareMangaDeviceParts(file('image/jpeg'))
    assert.equal(opaque.mimeType,'image/jpeg')
    assert.ok(opaque.parts.length>2)
    assert.equal(opaque.parts[0].top,0)
    assert.equal(opaque.parts.at(-1).top+opaque.parts.at(-1).height,4800)
    for(let i=0;i<opaque.parts.length;i++){
      const part=opaque.parts[i];assert.equal(part.mimeType,'image/jpeg');assert.equal(part.file.type,'image/jpeg');assert.match(part.file.name,/\.jpg$/)
      if(i)assert.equal(part.top,opaque.parts[i-1].top+opaque.parts[i-1].height-2)
    }
    const before=calls.filter(c=>c.type==='image/webp').length
    const transparent=await prepareMangaDeviceParts(file('image/png',true))
    assert.equal(transparent.mimeType,'image/png')
    assert.ok(transparent.parts.every(p=>p.mimeType==='image/png'&&p.quality===null&&p.file.name.endsWith('.png')))
    assert.equal(calls.filter(c=>c.type==='image/webp').length,before)
    assert.equal(maxActive,1)
  } finally {globalThis.document=prevDoc;globalThis.Image=prevImage}
})
