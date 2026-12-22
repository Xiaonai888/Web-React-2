import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { webcrypto } from 'node:crypto'
const source = await readFile(new URL('../src/utils/episodeViewIntegrity.js', import.meta.url), 'utf8')
const { createEpisodeViewEventId, attachEpisodeViewEventId } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'))
test('distinct IDs for fast and qualified', () => {
 const a = createEpisodeViewEventId(webcrypto), b = createEpisodeViewEventId(webcrypto)
 assert.match(a, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i)
 assert.notEqual(a,b)
})
test('secure fallback UUID', () => assert.equal(createEpisodeViewEventId({getRandomValues: b => b.fill(0)}), '00000000-0000-4000-8000-000000000000'))
test('preserves attribution and ID', () => { const b = {mode:'qualified', referral:'example'}; assert.deepEqual(attachEpisodeViewEventId(b,'id'), {...b,view_event_id:'id'}); assert.equal(b.view_event_id,undefined) })
test('legacy counting if crypto unavailable', () => assert.deepEqual(attachEpisodeViewEventId({mode:'fast'},createEpisodeViewEventId(null)),{mode:'fast'}))
