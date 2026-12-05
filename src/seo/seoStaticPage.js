import { DEFAULT_SEO_CONFIG } from './seoConfig.js'
import { projectSeoStory, storyPath } from './seoRegistry.js'
import { buildSeoMetadata, escapeMarkup, renderSeoHead } from './seoEngine.js'

// Standalone HTML, no app bundle, tracking, images, network calls or member data.
// Login query integration and HTTP response headers are handled by the later host adapter.
const labels = Object.freeze({
  km: ['ចូលគណនី', 'បង្កើតគណនី'],
  en: ['Log in', 'Create account'],
  zh: ['登录', '注册'],
  ko: ['로그인', '계정 만들기'],
  ja: ['ログイン', 'アカウントを作成'],
})
export function renderPublicStoryTitle(record, config = DEFAULT_SEO_CONFIG) {
  const story = projectSeoStory(record)
  if (!story) throw new TypeError('Ineligible public story')
  const path = storyPath(story.id)
  const metadata = buildSeoMetadata({ pathname: path, record, config })
  const returnTo = encodeURIComponent(path)
  const [login, register] = labels[story.language]
  return `<!doctype html>
<html lang="${escapeMarkup(story.language)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
${renderSeoHead(metadata)}
</head>
<body>
<main>
<p>${escapeMarkup(config.siteName)}</p>
<h1>${escapeMarkup(story.title)}</h1>
<nav><a href="/login?returnTo=${returnTo}">${escapeMarkup(login)}</a> <a href="/register?returnTo=${returnTo}">${escapeMarkup(register)}</a></nav>
</main>
</body>
</html>\n`
}
