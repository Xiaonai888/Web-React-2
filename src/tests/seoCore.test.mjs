import test from 'node:test'
import assert from 'node:assert/strict'
import { createSeoConfig, DEFAULT_SEO_CONFIG, INDEX_ROBOTS, NOINDEX_ROBOTS, SEO_LIMITS } from '../seo/seoConfig.js'
import { classifySeoPath, projectSeoStory, storyPath } from '../seo/seoRegistry.js'
import { buildSeoMetadata, renderSeoHead } from '../seo/seoEngine.js'
import { buildCatalogShard, removeCatalogStory, renderStorySitemap } from '../seo/seoCatalog.js'

const ID = '12345678-1234-1234-1234-123456789abc'
const OTHER = '22345678-1234-1234-1234-123456789abc'
const row = { id: ID, title: 'ចំណងជើង', language: 'km', eligible: true,
  description: 'SECRET', cover_url: 'SECRET', episodes: ['SECRET'], author: 'SECRET' }

test('central config supports domain migration without changing path', () => {
  const cfg = createSeoConfig({ siteUrl: 'https://www.shadowerabook.com' })
  assert.equal(buildSeoMetadata({ pathname: storyPath(ID), record: row, config: cfg }).canonical, `https://www.shadowerabook.com/story/${ID}`)
  assert.equal(DEFAULT_SEO_CONFIG.siteOrigin, 'https://www.shadowerabook.site')
  for (const invalid of ['http://example.com','https://a.example/path','https://a.example?x=1','https://a.example#x','https://user@a.example','https://a.example:123']) assert.throws(() => createSeoConfig({ siteUrl: invalid }))
})
test('config defines bounded weekly and monthly sync; no network IO', () => {
  assert.equal(SEO_LIMITS.incrementalSyncDays, 7)
  assert.equal(SEO_LIMITS.fullSyncDays, 30)
  assert.equal(SEO_LIMITS.syncBatchSize, 500)
  assert.equal(SEO_LIMITS.maxConcurrentSyncs, 1)
})
test('only exact canonical story path is eligible', () => {
  assert.equal(classifySeoPath(storyPath(ID)).type, 'story')
  for (const path of ['/', '/login', '/register', '/admin', '/author/page/a', `/story/${ID}/episode/123`, `/story/${ID}/`, `/story/${ID}?x=1`, `/story/${ID.toUpperCase()}`, '/story/invalid']) assert.equal(classifySeoPath(path).type, 'excluded')
  assert.throws(() => storyPath('../private'))
})
test('explicit eligibility, language and safe title are required', () => {
  for (const input of [null, {}, {...row,eligible:false}, {...row,eligible:undefined}, {...row,language:'th'}, {...row,title:''}, {...row,title:'x\nfoo'}, {...row,title:'x'.repeat(501)}, {...row,id:'invalid'}]) assert.equal(projectSeoStory(input), null)
  for (const language of ['km','en','zh','ko','ja']) assert.equal(projectSeoStory({...row,language}).language, language)
})
test('projection does not keep extra data', () => {
  assert.deepEqual(projectSeoStory(row), {id:ID,title:row.title,language:'km'})
})
test('metadata contains only title, no snippet/image and canonical', () => {
  const meta=buildSeoMetadata({pathname:storyPath(ID),record:row})
  assert.equal(meta.title, `${row.title} | Shadow`)
  assert.equal(meta.robots,INDEX_ROBOTS)
  const head=renderSeoHead(meta)
  assert.match(head,/nosnippet/)
  assert.match(head,/noimageindex/)
  assert.doesNotMatch(head,/SECRET|description|og:image/)
})
test('excluded, missing, mismatched and ineligible metadata fail closed', () => {
  for (const input of [{pathname:'/login',record:row},{pathname:storyPath(ID)},{pathname:storyPath(OTHER),record:row},{pathname:storyPath(ID),record:{...row,eligible:false}}]) {
    const meta=buildSeoMetadata(input)
    assert.equal(meta.robots,NOINDEX_ROBOTS)
    assert.equal(meta.canonical,null)
    assert.equal(meta.title,'Shadow')
  }
})
test('untrusted title is escaped in static HTML', () => {
  // Assert exact serialized output, not a regex-based HTML filter.
  for (const [title, escaped] of [
    ['</title><script>alert(1)</script>&"', '&lt;/title&gt;&lt;script&gt;alert(1)&lt;/script&gt;&amp;&quot;'],
    ['</TITLE><ScRiPt src=x></ScRiPt>', '&lt;/TITLE&gt;&lt;ScRiPt src=x&gt;&lt;/ScRiPt&gt;'],
    ["<img src=x onerror='alert(1)'>", '&lt;img src=x onerror=&#39;alert(1)&#39;&gt;'],
  ]) {
    const head=renderSeoHead(buildSeoMetadata({pathname:storyPath(ID),record:{...row,title}}))
    assert.equal(head, [
      `<title>${escaped} | Shadow</title>`,
      `<meta name="robots" content="${INDEX_ROBOTS}">`,
      `<link rel="canonical" href="${DEFAULT_SEO_CONFIG.siteOrigin}/story/${ID}">`,
    ].join('\n'))
  }
})
test('catalog is sorted, minimal, bounded and rejects invalid rows or duplicates', () => {
  const snapshot=buildCatalogShard([{...row,id:OTHER},row])
  assert.deepEqual(snapshot.map(x=>x.id),[ID,OTHER])
  assert.deepEqual(Object.keys(snapshot[0]),['id','title','language'])
  assert.throws(()=>buildCatalogShard([row,row]))
  assert.throws(()=>buildCatalogShard([{...row,eligible:false}]))
  assert.throws(()=>buildCatalogShard(new Array(SEO_LIMITS.maxSitemapUrls+1)))
})
test('sitemap has canonical URLs only, no content or fabricated lastmod', () => {
  const xml=renderStorySitemap([row],createSeoConfig({siteUrl:'https://www.shadowerabook.com'}))
  assert.match(xml,/<urlset xmlns=/)
  assert.ok(xml.includes(`https://www.shadowerabook.com/story/${ID}`))
  assert.doesNotMatch(xml,/SECRET|ចំណងជើង|lastmod|episode|shadowerabook\.site/)
  assert.throws(()=>renderStorySitemap([{...row,eligible:false}]))
})
test('removal helper removes only affected ID without mutating snapshot', () => {
  const snapshot=buildCatalogShard([row,{...row,id:OTHER}])
  assert.deepEqual(removeCatalogStory(snapshot,ID).map(x=>x.id),[OTHER])
  assert.equal(snapshot.length,2)
  assert.throws(()=>removeCatalogStory(snapshot,'invalid'))
})
