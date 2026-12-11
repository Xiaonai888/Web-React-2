import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createGuideProgressStore,
} from '../../src/components/author/creation-guide/creationGuideProgress.mjs'
import { getMangaGuideSteps } from '../../src/components/author/creation-guide/mangaGuideSteps.mjs'
import { GUIDE_BUTTONS, guideLocale } from '../../src/components/author/creation-guide/creationGuideText.mjs'
function createFixture() {
  let userId = 'account-a'
  let requests = 0
  let offline = false
  const values = new Map()
  const database = { 'account-a': {}, 'account-b': {} }
  const options = {
    getUserId: () => userId,
    getStorage: () => ({
      getItem: key => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
    }),
    send: async (id, type, stage) => {
      requests++
      if (offline) throw new Error('OFFLINE')
      database[id][`${type}:${stage}`] = true
      return { ...database[id] }
    },
  }
  return {
    create: () => createGuideProgressStore(options),
    setUser: id => { userId = id },
    setOffline: value => { offline = value },
    requests: () => requests,
    clearBrowser: () => values.clear(),
    database,
  }
}

test('permanent tutorial state is account-scoped and deduplicated', async () => {
  const fixture = createFixture()
  let store = fixture.create()

  assert.equal(store.pending('manga', 'story'), false)
  assert.equal(fixture.requests(), 0)
  store.accept('account-a', {})
  assert.equal(store.pending('manga', 'story'), true)

  store.complete('manga', 'story')
  store.complete('manga', 'story')
  await store.flush()
  assert.equal(store.pending('manga', 'story'), false)
  assert.equal(store.pending('manga', 'editor'), true)
  assert.equal(fixture.requests(), 1)

  store.complete('manga', 'story')
  await store.flush()
  assert.equal(fixture.requests(), 1)

  store.complete('manga', 'skip-all')
  await store.flush()
  for (const stage of ['story', 'editor', 'pages', 'publish']) {
    assert.equal(store.pending('manga', stage), false)
  }
  assert.equal(store.pending('novel', 'editor'), true)
  assert.equal(store.pending('chat_story', 'editor'), true)

  fixture.setUser('account-b')
  assert.equal(store.pending('manga', 'story'), false)
  store.accept('account-b', {})
  assert.equal(store.pending('manga', 'story'), true)

  fixture.clearBrowser()
  fixture.setUser('account-a')
  store = fixture.create()
  assert.equal(store.known(), false)
  store.accept('account-a', fixture.database['account-a'])
  assert.equal(store.pending('manga', 'story'), false)
  assert.equal(store.pending('manga', 'publish'), false)
  assert.equal(fixture.requests(), 2)
})

test('failed save remains pending across reload and retries only when flushed', async () => {
  const fixture = createFixture()
  let store = fixture.create()
  store.accept('account-a', {})
  fixture.setOffline(true)
  store.complete('chat_story', 'editor')
  await store.flush()
  assert.equal(fixture.requests(), 1)
  assert.equal(store.pending('chat_story', 'editor'), false)
  assert.deepEqual(fixture.database['account-a'], {})

  store = fixture.create()
  assert.equal(store.known(), true)
  assert.equal(store.pending('chat_story', 'editor'), false)
  assert.equal(fixture.requests(), 1)
  fixture.setOffline(false)
  await store.flush()
  assert.equal(fixture.requests(), 2)
  assert.equal(fixture.database['account-a']['chat_story:editor'], true)
  await store.flush()
  assert.equal(fixture.requests(), 2)
})

test('historical completion is permanent and never triggers a write', async () => {
  const fixture = createFixture()
  const store = fixture.create()
  store.accept('account-a', { 'novel:completed': true, 'chat_story:completed': true })
  // Stale account response must not reopen a completed tutorial.
  store.accept('account-a', {})
  for (const stage of ['story', 'editor', 'publish', 'skip-all']) {
    assert.equal(store.pending('novel', stage), false)
    store.complete('novel', stage)
  }
  assert.equal(store.pending('chat_story', 'editor'), false)
  assert.equal(store.pending('manga', 'editor'), true)
  await store.flush()
  assert.equal(fixture.requests(), 0)
})

test('all five languages and dynamic page limits', () => {
  for (const locale of ['en','km','zh','ja','ko']) {
    assert.ok(GUIDE_BUTTONS.skip[locale])
    for (const [stage, count] of [['story',2],['editor',3],['pages',2],['publish',5]]) {
      const steps = getMangaGuideSteps(stage, locale, { minPages: 5, maxPages: 50 })
      assert.equal(steps.length, count)
      assert.equal(new Set(steps.map(x=>x.id)).size, count)
      for (const item of steps) assert.ok(item.title && item.description && item.selector.startsWith('[data-creation-guide='))
    }
    const limits = getMangaGuideSteps('editor', locale, {minPages: 5,maxPages:50}).at(-1).description
    assert.match(limits,/5/); assert.match(limits,/50/); assert.doesNotMatch(limits,/\{min\}|\{max\}/)
  }
  assert.equal(getMangaGuideSteps('publish','en',{showStorySettings:false}).length,4)
  assert.equal(guideLocale('zh-CN'),'zh')
})

test('Novel and Manga creation instructions have real anchors in both pages', async () => {
  const { getNovelGuideSteps, getCreationStorySteps } = await import('../../src/components/author/creation-guide/novelGuideSteps.mjs')
  const { readFileSync } = await import('node:fs')
  const create = readFileSync(new URL('../../src/pages/Author/CreateStoryPage.jsx', import.meta.url), 'utf8')
  const episode = readFileSync(new URL('../../src/pages/Author/EpisodeEditorPage.jsx', import.meta.url), 'utf8')
  for (const locale of ['en', 'km', 'zh', 'ja', 'ko']) {
    for (const type of ['manga', 'novel']) {
      const steps = getCreationStorySteps(type, locale)
      assert.equal(steps.length, 3)
      for (const item of steps) {
        assert.ok(item.title && item.description)
        assert.ok(create.includes(item.selector.slice(1, -1)), item.id)
      }
    }
    for (const [stage, count] of [['editor',10],['publish',5]]) {
      const steps = getNovelGuideSteps(stage, locale)
      assert.equal(steps.length, count)
      assert.equal(new Set(steps.map(item => item.id)).size, count)
      for (const item of steps) {
        assert.ok(item.title && item.description)
        const anchor = item.selector.match(/"([^"]+)"/)[1]
        assert.ok(episode.includes(`data-creation-guide="${anchor}"`) || episode.includes(`guideAnchor="${anchor}"`), anchor)
      }
    }
    assert.equal(getNovelGuideSteps('publish',locale,{showStorySettings:false}).length,4)
    for (const stage of ['editor','pages','publish']) {
      for (const item of getMangaGuideSteps(stage,locale,{minPages:1,maxPages:100})) {
        assert.ok(episode.includes(item.selector.slice(1,-1)), item.id)
      }
    }
  }
  assert.deepEqual(getCreationStorySteps('chat_story','en'), [])
  assert.deepEqual(getNovelGuideSteps('pages','en'), [])
  assert.match(episode, /editorFocused \|\| showNovelCreationGuide/)
  for (const anchor of ['novel-basic-tools','novel-author-words','novel-image','novel-ai','novel-youtube','novel-find']) {
    assert.equal(episode.split(`guideAnchor="${anchor}"`).length-1,2)
  }
})
