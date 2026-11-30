import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

const sharedPath = 'src/pages/Shared/SharedProfileQrPage.jsx'
const readerPath = 'src/pages/ReaderProfiles/ReaderShareProfilePage.jsx'
const appPath = 'src/App.jsx'
const optionsPath = 'src/pages/Author/AuthorPageOptionsPage.jsx'
const read = path => readFileSync(path, 'utf8')
const hash = content => createHash('sha1').update(`blob ${Buffer.byteLength(content)}\0`).update(content).digest('hex')
const expected = '176a8a4becff2258c783f2f61f5a556112f1cf4d'
const original = read(sharedPath)
if (hash(original) !== expected || hash(read(readerPath)) !== expected) throw new Error('Original or clone has changed. Stop and review before refactoring.')

function once(source, old, next) {
  const first = source.indexOf(old)
  if (first < 0 || source.indexOf(old, first + old.length) >= 0) throw new Error(`Expected exactly one match: ${old.slice(0, 160)}`)
  return source.slice(0, first) + next + source.slice(first + old.length)
}

function between(source, start, end, next) {
  const first = source.indexOf(start)
  const last = source.indexOf(end, first + start.length)
  if (first < 0 || last < 0 || source.indexOf(start, first + start.length) >= 0) throw new Error(`Cannot locate block: ${start}`)
  return source.slice(0, first) + next + source.slice(last)
}

let shared = original
shared = once(shared, "import QRCode from 'qrcode'", "import QRCode from 'qrcode'\nimport { parseProfileQr } from '../../utils/profileQrIdentity'\nimport { getActiveReaderToken } from '../../utils/readerActiveAccount'")
shared = between(shared, 'function getAuthToken() {', 'function readJsonStorage(', '')
shared = once(shared, 'export default function ReaderShareProfilePage() {', 'export default function SharedProfileQrPage({ identity, authToken, onClose }) {')
shared = between(shared, '  const user = useMemo(() => getStoredUser(), [])', '  const savedSettings = useMemo(', `  const { username, shareUrl: profileUrl, storageId, imagePath, type } = identity
  const settingsKey = SHARE_SETTINGS_STORAGE_PREFIX + storageId
  const customImageKey = CUSTOM_IMAGE_STORAGE_PREFIX + storageId
  const isCurrentSession = () => Boolean(authToken && getActiveReaderToken() === authToken)
`)
shared = between(shared, "  const username = String(user?.username || 'reader')", '  const selectedEmoji =', '')
shared = between(shared, '  useEffect(() => {\n    if (!getAuthToken()', '  useEffect(() => {\n    let cancelled = false', '')
shared = once(shared, '    localStorage.setItem(\n      settingsKey,\n      JSON.stringify({ mode, emojiKey, colorKey })\n    )', '    try {\n      localStorage.setItem(settingsKey, JSON.stringify({ mode, emojiKey, colorKey }))\n    } catch {}')
shared = once(shared, '    localStorage.removeItem(customImageKey)\n\n    const token = getAuthToken()\n    if (!token) return', '    try { localStorage.removeItem(customImageKey) } catch {}\n\n    const token = authToken\n    if (!token || getActiveReaderToken() !== token) return')
shared = once(shared, 'fetch(`${API_BASE_URL}/api/share-profile/custom-image`, {', 'fetch(`${API_BASE_URL}${imagePath}`, {')
shared = once(shared, '  }, [customImageKey, savedCustomImage?.expiresAt])', '  }, [customImageKey, savedCustomImage?.expiresAt, authToken, imagePath])')
shared = once(shared, '    const token = getAuthToken()\n\n    if (!token) {', '    const token = authToken\n\n    if (!isCurrentSession()) {')
shared = once(shared, "      const formData = new FormData()", "      if (!isCurrentSession()) return\n      const formData = new FormData()")
shared = once(shared, '        `${API_BASE_URL}/api/share-profile/custom-image`,', '        `${API_BASE_URL}${imagePath}`,')
shared = once(shared, '      localStorage.setItem(customImageKey, JSON.stringify(nextImage))', '      if (!isCurrentSession()) return\n      try { localStorage.setItem(customImageKey, JSON.stringify(nextImage)) } catch {}')
shared = once(shared, "    if (!qrDataUrl) {", "    if (!isCurrentSession() || !qrDataUrl) {")
for (const [old, next] of [
  ['Shadow Reader Profile', 'Shadow Author Page'],
  ['ប្រវត្តិរូបអ្នកអាន Shadow', 'ទំព័រអ្នកនិពន្ធ Shadow'],
  ['Shadow 读者主页', 'Shadow 作者主页'],
  ['Shadow 読者プロフィール', 'Shadow 著者ページ'],
  ['Shadow 독자 프로필', 'Shadow 작가 페이지'],
]) {
  shared = once(shared, `    profileArtworkLabel: '${old}',`, `    profileArtworkLabel: '${old}',\n    authorArtworkLabel: '${next}',`)
}
shared = once(shared, "t('readerShareProfilePage.profileArtworkLabel'),", "t(type === 'author' ? 'readerShareProfilePage.authorArtworkLabel' : 'readerShareProfilePage.profileArtworkLabel'),")
shared = once(shared, '    t,\n    username,\n  ])', '    t,\n    username,\n    type,\n    authToken,\n  ])')
shared = once(shared, '      const blob = await createShareArtwork()\n      const url', '      const blob = await createShareArtwork()\n      if (!isCurrentSession()) return\n      const url')
shared = once(shared, '      const blob = await createShareArtwork()\n      const file', '      const blob = await createShareArtwork()\n      if (!isCurrentSession()) return\n      const file')
shared = once(shared, '  async function handleCopyLink() {\n    try {', '  async function handleCopyLink() {\n    if (!isCurrentSession()) return\n    try {')
shared = between(shared, '  function handleScannedResult(decodedText) {', '  return (\n    <div className="min-h-[100dvh]', `  function handleScannedResult(decodedText) {
    if (!isCurrentSession()) return
    const path = parseProfileQr(decodedText, window.location.origin)
    setScannerOpen(false)
    if (!path) {
      showMessage(t('readerShareProfilePage.invalidShadowQr'))
      return
    }
    navigate(path)
  }

`)
shared = once(shared, 'onClick={() => navigate(-1)}', 'onClick={onClose}')

let app = read(appPath)
app = once(app, "const ReaderShareProfilePage = lazy(() =>\n  import('./pages/ReaderProfiles/ReaderShareProfilePage')\n)", "const ProfileQrEntry = lazy(() => import('./pages/Shared/ProfileQrEntry'))")
app = once(app, '<ReaderShareProfilePage />', '<ProfileQrEntry key="reader-qr" type="reader" />')
app = once(app, "    '/author/page-options',", "    '/author/page-options',\n    '/author/page-qr',")
const anchor = `        <Route
  path="/author/page-options"`
app = once(app, anchor, `        <Route path="/author/page-qr" element={<LazyPage><ProfileQrEntry key="author-qr" type="author" /></LazyPage>} />\n\n${anchor}`)

let options = read(optionsPath)
for (const [old, next] of [
  ['Copy Page link', 'Page QR Code'],
  ['ចម្លងតំណទំព័រ', 'QR Code ទំព័រ'],
  ['复制主页链接', '主页二维码'],
  ['ページリンクをコピー', 'ページQRコード'],
  ['페이지 링크 복사', '페이지 QR 코드'],
]) {
  options = once(options, `    "copyPageLink": "${old}",`, `    "copyPageLink": "${old}",\n    "pageQrCode": "${next}",`)
}
const menuRow = `          <ToolRow icon="fa-regular fa-copy" label={t('authorPageOptions.copyPageLink')} onClick={copyPageLink} />`
options = once(options, menuRow, `${menuRow}\n          <ToolRow icon="fa-solid fa-qrcode" label={t('authorPageOptions.pageQrCode')} onClick={() => navigate('/author/page-qr')} />`)

for (const [path, content] of [[sharedPath, shared], [appPath, app], [optionsPath, options]]) writeFileSync(path, content)
console.log('Shared QR refactored. Original ReaderShareProfilePage.jsx retained for rollback.')
