import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeSeoReturnTo, readSeoReturnTo, buildSeoAuthPath } from '../seo/seoReturnTo.js'
import { resolveSeoDocumentMetadata, applySeoDocumentHead } from '../seo/seoDocumentHead.js'
import { createSeoConfig, INDEX_ROBOTS, NOINDEX_ROBOTS } from '../seo/seoConfig.js'
const id = '4e8a7cb3-711e-4b3a-a55c-3db2716d0058'
const episode = 'a0000000-0000-0000-0000-000000000001'
const path = `/story/${id}`
const record = { id, title: 'ចំណងជើង', language: 'km', eligible: true, description: 'PRIVATE', cover: 'PRIVATE' }

test('canonical story and episode return paths round trip', () => {
  for (const target of [path, `${path}/episode/${episode}`]) {
    assert.equal(normalizeSeoReturnTo(target), target)
    for (const kind of ['login', 'register']) {
      const url = new URL(buildSeoAuthPath(kind, target), 'https://example.test')
      assert.equal(url.pathname, `/${kind}`)
      assert.equal(readSeoReturnTo(url.search), target)
    }
  }
})
test('reject external, malformed, encoded and noncanonical redirect targets', () => {
  for (const value of [null, '', '//evil.test', 'https://evil.test', '/\\evil.test', '/admin', '/me', '/story/invalid', `/story/${id.toUpperCase()}`, `${path}/`, `${path}?x=1`, `${path}#x`, `${path}\n`, `${path}/episode/invalid`, `${path}/../me`, encodeURIComponent(path)]) {
    assert.equal(normalizeSeoReturnTo(value), null, String(value))
  }
})
test('query is decoded only once and duplicates rejected', () => {
  assert.equal(readSeoReturnTo(`?returnTo=${encodeURIComponent(path)}&returnTo=${encodeURIComponent(path)}`), null)
  assert.equal(readSeoReturnTo(`?returnTo=${encodeURIComponent(encodeURIComponent(path))}`), null)
  assert.equal(readSeoReturnTo('?returnTo=%2F%2Fevil.test'), null)
  assert.equal(readSeoReturnTo('?other=1'), null)
  assert.equal(buildSeoAuthPath('login', '//evil.test'), '/login')
  assert.throws(() => buildSeoAuthPath('evil', path))
})
test('React app defaults to noindex even with eligible story data', () => {
  const meta = resolveSeoDocumentMetadata({ pathname: path, record })
  assert.deepEqual(meta, { title: 'Shadow', robots: NOINDEX_ROBOTS, canonical: null, language: null })
})
test('only explicit title-only view may emit canonical index metadata', () => {
  const config = createSeoConfig({ siteUrl: 'https://www.example.com' })
  const meta = resolveSeoDocumentMetadata({ pathname: path, record, publicTitleOnly: true, config })
  assert.deepEqual(meta, { title: 'ចំណងជើង | Shadow', robots: INDEX_ROBOTS, canonical: `https://www.example.com${path}`, language: 'km' })
  assert.equal(JSON.stringify(meta).includes('PRIVATE'), false)
})
test('invalid or excluded routes remain noindex even with explicit public mode', () => {
  for (const options of [{ pathname: `${path}/episode/${episode}`, record }, { pathname: path, record: { ...record, eligible: false } }, { pathname: path, record: { ...record, id: episode } }]) {
    assert.equal(resolveSeoDocumentMetadata({ ...options, publicTitleOnly: true }).robots, NOINDEX_ROBOTS)
  }
})
// Lightweight DOM contract fixture (not a browser or React integration test).
function fakeDocument() {
  const nodes = []
  const head = {
    querySelectorAll(selector) {
      return nodes.filter(node => selector.split(', ').some(s => {
        const match = /^(\w+)\[(\w+)="([^"]+)"\]$/.exec(s)
        return match && node.tag === match[1] && node.attrs[match[2]] === match[3]
      }))
    },
    appendChild(node) { nodes.push(node); node.parentNode = head },
  }
  const doc = { title: 'Old', head, createElement(tag) { return { tag, attrs: {}, parentNode: null, setAttribute(k,v) { this.attrs[k]=v }, remove() { const i=nodes.indexOf(this); if(i>=0) nodes.splice(i,1); this.parentNode=null } } } }
  return doc
}
test('document head removes duplicate rules and stale canonical on route change', () => {
  const doc = fakeDocument()
  for (const name of ['robots','robots','googlebot','bingbot','viewport']) {
    const node=doc.createElement('meta'); node.setAttribute('name',name); node.setAttribute('content','old'); doc.head.appendChild(node)
  }
  applySeoDocumentHead(doc, { pathname: path, record, publicTitleOnly: true })
  assert.equal(doc.title, 'ចំណងជើង | Shadow')
  assert.equal(doc.head.querySelectorAll('meta[name="robots"]').length, 1)
  assert.equal(doc.head.querySelectorAll('meta[name="googlebot"], meta[name="bingbot"]').length, 0)
  assert.equal(doc.head.querySelectorAll('link[rel="canonical"]').length, 1)
  applySeoDocumentHead(doc, { pathname: '/login' })
  assert.equal(doc.title, 'Shadow')
  assert.equal(doc.head.querySelectorAll('link[rel="canonical"]').length, 0)
  assert.equal(doc.head.querySelectorAll('meta[name="robots"]')[0].attrs.content, NOINDEX_ROBOTS)
  assert.equal(doc.head.querySelectorAll('meta[name="viewport"]')[0].attrs.content, 'old')
})
test('head helper tolerates unavailable document without side effects', () => {
  assert.equal(applySeoDocumentHead(null), null)
})
