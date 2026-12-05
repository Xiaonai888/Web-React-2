import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, writeFile, rm, readdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createSeoConfig } from '../seo/seoConfig.js'
import { renderPublicStoryTitle } from '../seo/seoStaticPage.js'
import { buildStaticSeoArtifacts, renderSeoRobots, MAX_SNAPSHOT_RECORDS } from '../seo/seoStaticArtifacts.js'
import { planSeoSync, seoMutationPriority } from '../seo/seoSyncPolicy.js'
import { buildOffline } from '../../scripts/seo-build-static.mjs'
const a = { id:'12345678-1234-1234-1234-123456789abc', title:'រឿង <script> &', language:'km', eligible:true, description:'SECRET', cover:'SECRET', episodes:['SECRET'] }
const b = { ...a, id:'22345678-1234-1234-1234-123456789abc', title:'Other' }
const cfg = createSeoConfig({siteUrl:'https://www.shadowerabook.com'})
const DAY = 86400000

test('guest HTML contains title only, safe escaping, no JS or content requests', () => {
 const html=renderPublicStoryTitle(a,cfg)
 assert.match(html,/<h1>រឿង &lt;script&gt; &amp;<\/h1>/)
 assert.match(html,/nosnippet/); assert.match(html,/shadowerabook\.com\/story\//)
 assert.match(html,/\/login\?returnTo=%2Fstory%2F/)
 assert.doesNotMatch(html,/<script|<img|SECRET|\/api\/|description|\.site\/story/)
})
test('all five languages render; invalid or ineligible rows never render', () => {
 for (const language of ['km','en','zh','ko','ja']) assert.match(renderPublicStoryTitle({...a,language}),new RegExp(`<html lang="${language}">`))
 assert.throws(()=>renderPublicStoryTitle({...a,eligible:false})); assert.throws(()=>renderPublicStoryTitle({...a,id:'../foo'}))
})
test('shards store minimal records and deterministic canonical sitemap index', () => {
 const files=buildStaticSeoArtifacts([b,a],cfg)
 assert.deepEqual(JSON.parse(files.get('catalog/12.json')),[{id:a.id,title:a.title,language:a.language}])
 assert.deepEqual(JSON.parse(files.get('catalog/manifest.json')).prefixes,['12','22'])
 assert.match(files.get('sitemap.xml'),/sitemap-stories-12\.xml/)
 assert.match(files.get('sitemap-stories-22.xml'),new RegExp(b.id))
 assert.doesNotMatch([...files.values()].join('\n'),/SECRET|\.site\/|<lastmod>/)
 assert.deepEqual([...files], [...buildStaticSeoArtifacts([a,b],cfg)])
})
test('snapshot fails closed for duplicates, incomplete rows and total cap', () => {
 assert.throws(()=>buildStaticSeoArtifacts([a,a])); assert.throws(()=>buildStaticSeoArtifacts([{...a,eligible:false}]))
 assert.throws(()=>buildStaticSeoArtifacts(new Array(MAX_SNAPSHOT_RECORDS+1)))
})
test('empty snapshot and robots use configured origin', () => {
 assert.match(buildStaticSeoArtifacts([],cfg).get('sitemap.xml'),/<urlset/)
 assert.match(renderSeoRobots(cfg),/Sitemap: https:\/\/www\.shadowerabook\.com\/sitemap\.xml/)
})
test('weekly and monthly policy, lock and timestamp validation', () => {
 assert.equal(planSeoSync({now:30*DAY}),'full')
 assert.equal(planSeoSync({now:6*DAY,lastFull:0}),'skip')
 assert.equal(planSeoSync({now:7*DAY,lastFull:0}),'incremental')
 assert.equal(planSeoSync({now:30*DAY,lastFull:0,lastIncremental:28*DAY}),'full')
 assert.equal(planSeoSync({now:30*DAY,lastFull:0,running:true}),'skip')
 assert.throws(()=>planSeoSync({now:1,lastFull:2}))
})
test('security mutations bypass schedule, engagement changes ignored', () => {
 for (const k of ['delete','private','admin-disable','eligibility-revoked']) assert.equal(seoMutationPriority(k),'immediate-remove')
 for (const k of ['publish','title-change','restore']) assert.equal(seoMutationPriority(k),'next-sync')
 for (const k of ['episode','views','likes','cover','description']) assert.equal(seoMutationPriority(k),'ignore')
 assert.throws(()=>seoMutationPriority('typo'))
})
test('offline build writes separate snapshot and refuses incomplete or existing output', async () => {
 const dir=await mkdtemp(join(tmpdir(),'shadow-seo-test-'))
 try {
  const input=join(dir,'input.json'), output=join(dir,'snapshot')
  await writeFile(input,JSON.stringify({complete:true,count:1,records:[a]}))
  assert.equal((await buildOffline({input,output,siteUrl:cfg.siteOrigin})).count,1)
  const xml=await readFile(join(output,'sitemap.xml'),'utf8')
  await assert.rejects(buildOffline({input,output,siteUrl:cfg.siteOrigin}))
  await writeFile(input,JSON.stringify({complete:false,count:1,records:[a]}))
  await assert.rejects(buildOffline({input,output:join(dir,'bad'),siteUrl:cfg.siteOrigin}))
  assert.equal(await readFile(join(output,'sitemap.xml'),'utf8'),xml)
  assert.deepEqual((await readdir(dir)).sort(),['input.json','snapshot'])
 } finally { await rm(dir,{recursive:true,force:true}) }
})
