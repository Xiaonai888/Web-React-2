const fs = require('node:fs')
const path = require('node:path')
const appPath = path.join(process.cwd(), 'src', 'App.jsx')
const hookPath = path.join(process.cwd(), 'src', 'utils', 'useAuthorThemeScope.js')
const cssPath = path.join(process.cwd(), 'src', 'utils', 'authorThemeGlobal.css')
const importLine = "import { useAuthorThemeScope } from './utils/useAuthorThemeScope'"
const headAnchor = "import { hasPendingStoryLanguageOnboarding } from './components/StoryLanguageOnboardingGate'"
const hookAnchor = /function AppShell\(\) \{\r?\n  const location = useLocation\(\)/
const safeFlags = (fs.constants.O_NOFOLLOW ?? 0) | (fs.constants.O_NONBLOCK ?? 0)
function openRegular(file, flags) {
  const fd = fs.openSync(file, flags | safeFlags)
  try {
    if (!fs.fstatSync(fd).isFile()) throw new Error(`Not a regular file: ${file}`)
    return fd
  } catch (error) { fs.closeSync(fd); throw error }
}
let appFd
try {
  // Check prerequisites by opening them, and use the same descriptor for
  // validation, reading and updating App.jsx. No existsSync/read/write race.
  for (const file of [hookPath, cssPath]) {
    const fd = openRegular(file, fs.constants.O_RDONLY)
    fs.closeSync(fd)
  }
  appFd = openRegular(appPath, fs.constants.O_RDWR)
} catch (error) {
  throw new Error('Run from the Web-React-2 project root after copying src/utils files', { cause: error })
}
try {
  const original = fs.readFileSync(appFd, 'utf8')
  let app = original
  const newline = app.includes('\r\n') ? '\r\n' : '\n'
  if (!app.includes(headAnchor) || !hookAnchor.test(app)) throw Error('App.jsx layout changed: no files modified')
  if (!app.includes(importLine)) app = app.replace(headAnchor, `${headAnchor}${newline}${importLine}`)
  if (!app.includes('useAuthorThemeScope(location.pathname)')) {
    app = app.replace(hookAnchor, `function AppShell() {${newline}  const location = useLocation()${newline}  useAuthorThemeScope(location.pathname)`)
  }
  if (app !== original) {
    const bytes = Buffer.from(app, 'utf8')
    let offset = 0
    while (offset < bytes.length) {
      const written = fs.writeSync(appFd, bytes, offset, bytes.length - offset, offset)
      if (!written) throw new Error('Failed to write App.jsx')
      offset += written
    }
    fs.ftruncateSync(appFd, bytes.length)
    fs.fsyncSync(appFd)
  }
} finally { fs.closeSync(appFd) }
process.stdout.write('DONE: src/App.jsx updated without replacing its existing functions\n')
