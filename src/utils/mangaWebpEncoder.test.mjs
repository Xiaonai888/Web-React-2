import test from 'node:test'
import assert from 'node:assert/strict'
import { createMangaWebpEncoder } from './mangaWebpEncoder.js'

// Header-shaped fixture for routing tests only; not a real encoded image.
const webp = Uint8Array.from([82,73,70,70,8,0,0,0,87,69,66,80,86,80,56,32])
const blob = (type) => new Blob([webp], { type })
function canvas(result) {
  return {
    width: 1, height: 1, calls: 0, reads: 0,
    toBlob(callback, type, quality) {
      this.calls++
      assert.equal(type, 'image/webp')
      assert.equal(quality, 0.82)
      callback(result)
    },
    getContext() {
      return { getImageData: () => { this.reads++; return { width: 1, height: 1, data: new Uint8ClampedArray(4) } } }
    },
  }
}

test('native path returns original blob and never loads WASM', async () => {
  const native = blob('image/webp')
  const c = canvas(native)
  const encode = createMangaWebpEncoder({ loadEncoder: () => assert.fail('unexpected WASM load') })
  assert.equal(await encode(c, 0.82), native)
  assert.equal(c.calls, 1)
  assert.equal(c.reads, 0)
})

test('PNG fallback uses WASM and remembers unsupported native format', async () => {
  let loads = 0, encodes = 0
  const encode = createMangaWebpEncoder({ loadEncoder: async () => {
    loads++
    return async (pixels, options) => {
      encodes++
      assert.equal(pixels.data.length, 4)
      assert.equal(options.quality, 82)
      return webp.buffer
    }
  } })
  const first = canvas(blob('image/png'))
  const next = canvas(blob('image/png'))
  assert.equal((await encode(first, 0.82)).type, 'image/webp')
  assert.equal((await encode(next, 0.82)).type, 'image/webp')
  assert.equal(first.calls, 1)
  assert.equal(next.calls, 0)
  assert.equal(loads, 1)
  assert.equal(encodes, 2)
})

test('transient null native result does not disable native path', async () => {
  const encode = createMangaWebpEncoder({ loadEncoder: async () => async () => webp.buffer })
  assert.equal((await encode(canvas(null), 0.82)).type, 'image/webp')
  const native = blob('image/webp')
  const next = canvas(native)
  assert.equal(await encode(next, 0.82), native)
  assert.equal(next.calls, 1)
})

test('invalid WASM bytes are rejected, not renamed to WebP', async () => {
  const encode = createMangaWebpEncoder({ loadEncoder: async () => async () => new Uint8Array(16).buffer })
  await assert.rejects(encode(canvas(blob('image/png')), 0.82), { code: 'MANGA_DEVICE_WEBP_WASM_FAILED' })
})

test('cancellation avoids loading WASM', async () => {
  const controller = new AbortController()
  controller.abort()
  const encode = createMangaWebpEncoder({ loadEncoder: () => assert.fail('unexpected WASM load') })
  await assert.rejects(encode(canvas(null), 0.82, controller.signal), { name: 'AbortError' })
})

test('cancellation during fallback load prevents pixel reading', async () => {
  const controller = new AbortController()
  const c = canvas(blob('image/png'))
  const encode = createMangaWebpEncoder({ loadEncoder: async () => {
    controller.abort()
    return async () => assert.fail('unexpected encode')
  } })
  await assert.rejects(encode(c, 0.82, controller.signal), { name: 'AbortError' })
  assert.equal(c.reads, 0)
})

test('software jobs are serialized', async () => {
  let active = 0
  const encode = createMangaWebpEncoder({ loadEncoder: async () => async () => {
    active++
    assert.equal(active, 1)
    await new Promise(resolve => setImmediate(resolve))
    active--
    return webp.buffer
  } })
  await Promise.all([encode(canvas(null), 0.82), encode(canvas(null), 0.82)])
})
