const PREFIX = 'shadow_author_creation_guide_v1'
const sessionValues = new Map()
export const GUIDE_STAGES = Object.freeze(['story', 'editor', 'pages', 'publish'])
export function guideKey(type, stage) {
  if (!['manga', 'novel'].includes(type)) throw new Error('Unsupported guide type')
  if (stage !== 'skip-all' && !GUIDE_STAGES.includes(stage)) throw new Error('Unsupported guide stage')
  return `${PREFIX}:${type}:${stage}`
}
function browserStorage() {
  try { return globalThis.localStorage } catch { return undefined }
}
function has(key, storage) {
  try { return storage?.getItem(key) === '1' || sessionValues.get(key) === '1' } catch { return sessionValues.get(key) === '1' }
}
function set(key, storage) {
  sessionValues.set(key, '1')
  try { storage?.setItem(key, '1') } catch { /* Keep current session working if storage is blocked. */ }
}
export function isGuidePending(type, stage, storage = browserStorage()) {
  return !has(guideKey(type, 'skip-all'), storage) && !has(guideKey(type, stage), storage)
}
export function finishGuideStage(type, stage, storage = browserStorage()) {
  set(guideKey(type, stage), storage)
}
export function skipAllGuideStages(type, storage = browserStorage()) {
  set(guideKey(type, 'skip-all'), storage)
}
