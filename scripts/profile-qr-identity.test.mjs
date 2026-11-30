import test from 'node:test'
import assert from 'node:assert/strict'
import { createProfileQrIdentity, parseProfileQr } from '../src/utils/profileQrIdentity.js'

const origin = 'https://shadowerabook.site'
const reader = { id: 'r1', username: '@Dara' }
const author = { id: 'p1', user_id: 'r1', page_username: '@Dara' }

test('same username never mixes links or storage', () => {
  const r = createProfileQrIdentity('reader', reader, author, origin)
  const a = createProfileQrIdentity('author', reader, author, origin)
  assert.equal(r.shareUrl, `${origin}/profile?username=Dara`)
  assert.equal(a.shareUrl, `${origin}/author/page/Dara`)
  assert.equal(r.storageId, 'r1')
  assert.equal(a.storageId, 'author:r1:p1')
  assert.equal(r.imagePath, '/api/share-profile/custom-image')
  assert.equal(a.imagePath, '/api/share-profile/custom-image?type=author&pageId=p1')
  assert.notEqual(r.storageId, a.storageId)
})

test('reject wrong owner, absent id and missing username', () => {
  assert.equal(createProfileQrIdentity('author', reader, { ...author, user_id: 'r2' }, origin), null)
  assert.equal(createProfileQrIdentity('author', reader, { ...author, id: '' }, origin), null)
  assert.equal(createProfileQrIdentity('reader', { ...reader, username: '' }, null, origin), null)
  assert.equal(createProfileQrIdentity('invalid', reader, author, origin), null)
})

test('rename changes link without changing storage', () => {
  const a = createProfileQrIdentity('author', reader, author, origin)
  const renamed = createProfileQrIdentity('author', reader, { ...author, page_username: 'New' }, origin)
  assert.equal(a.storageId, renamed.storageId)
  assert.equal(renamed.shareUrl, `${origin}/author/page/New`)
})

test('scanner recognizes both public routes and rejects unsafe routes', () => {
  assert.equal(parseProfileQr(`${origin}/profile?username=Dara`, origin), '/profile?username=Dara')
  assert.equal(parseProfileQr('https://www.shadowerabook.site/author/page/Dara', origin), '/author/page/Dara')
  for (const url of ['https://evil.test/author/page/Dara', `${origin}/author/page/store`, `${origin}/author/page/Dara/options`, `${origin}/author/page/%2F`, `${origin}/profile`, 'javascript:alert(1)', 'https://user@shadowerabook.site/author/page/Dara']) assert.equal(parseProfileQr(url, origin), null)
})
