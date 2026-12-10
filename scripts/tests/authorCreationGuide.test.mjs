import test from 'node:test'
import assert from 'node:assert/strict'
import { guideKey, isGuidePending, finishGuideStage, skipAllGuideStages } from '../../src/components/author/creation-guide/creationGuideProgress.mjs'
import { getMangaGuideSteps } from '../../src/components/author/creation-guide/mangaGuideSteps.mjs'
import { GUIDE_BUTTONS, guideLocale } from '../../src/components/author/creation-guide/creationGuideText.mjs'
const values = new Map()
const storage = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) }
test('stage completion and skip all are separate, and Manga does not disable Novel', () => {
  assert.equal(isGuidePending('manga', 'story', storage), true)
  finishGuideStage('manga', 'story', storage)
  assert.equal(values.get(guideKey('manga', 'story')), '1')
  assert.equal(isGuidePending('manga', 'story', storage), false)
  assert.equal(isGuidePending('manga', 'editor', storage), true)
  skipAllGuideStages('manga', storage)
  for (const stage of ['story','editor','pages','publish']) assert.equal(isGuidePending('manga', stage, storage), false)
  assert.equal(isGuidePending('novel', 'story', storage), true)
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
