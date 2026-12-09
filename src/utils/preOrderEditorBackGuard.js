// Page-local guard for the BrowserRouter editor. It creates one same-URL
// history entry only after an edit or opening a book. Never blocks other routes.
export function createPreOrderBackGuard(win, onBack) {
  const marker = '__shadowPreOrderEditorBack'
  const token = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`
  let baseUrl = ''
  let baseIndex = null
  let pending = null
  let disposed = false
  const ownsTop = () => win.history.state?.[marker] === token

  function arm() {
    if (disposed || pending || ownsTop()) return
    const state = win.history.state
    if (!state || !Number.isSafeInteger(state.idx)) return
    baseUrl = win.location.href
    baseIndex = state.idx
    win.history.pushState({ ...state, idx: state.idx + 1, [marker]: token }, '', baseUrl)
  }

  function handlePop() {
    if (disposed) return
    // Only handle the immediately preceding entry in this editor. Never
    // redirect a multi-entry traversal or a navigation into another page.
    if (win.location.href !== baseUrl || win.history.state?.idx !== baseIndex) {
      pending = null
      return
    }
    if (pending) {
      const callback = pending
      pending = null
      callback()
      return
    }
    onBack({ arm })
  }

  function release(callback = () => {}) {
    if (disposed || pending) return
    if (!ownsTop()) { callback(); return }
    pending = callback
    win.history.back()
  }

  win.addEventListener('popstate', handlePop)
  return { arm, release, dispose() {
    disposed = true
    pending = null
    win.removeEventListener('popstate', handlePop)
  } }
}
