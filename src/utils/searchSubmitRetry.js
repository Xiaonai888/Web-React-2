// Local correction is only a hint. Verify via the original live search API,
// retaining every scope/filter/header and allowing at most one retry.
const compact = value => String(value ?? '').normalize('NFKC').replace(/[\s\u200B-\u200D\u2060\uFEFF]/gu,'').toLowerCase()
const supported = url => url.pathname === '/api/public/stories' || url.pathname === '/api/discover-search'
const firstPage = url => !url.searchParams.get('cursor') && !url.searchParams.get('offset') && !url.searchParams.has('new_arrivals_pagination')

export function prepareSearchSubmitUrl(url, submitted = false) {
  const next = new URL(url)
  next.searchParams.delete('search_submit')
  next.searchParams.delete('search_learn_from')
  if (submitted === true && supported(next) && firstPage(next)) next.searchParams.set('search_submit','1')
  return next.toString()
}

function storyRows(url,data) {
  if (url.pathname === '/api/public/stories') return Array.isArray(data?.stories) ? data.stories : null
  return Array.isArray(data?.sections?.stories) ? data.sections.stories : null
}

export async function verifySearchSubmitCorrection({ url, originalData, submitted = false, fetchOptions = {}, fetchImpl = globalThis.fetch } = {}) {
  if (submitted !== true || originalData?.ok !== true || fetchOptions.signal?.aborted || typeof fetchImpl !== 'function') return null
  try {
    const retry = new URL(url)
    if (!supported(retry) || !firstPage(retry) || retry.searchParams.get('search_submit') !== '1') return null
    const key = retry.pathname === '/api/discover-search' ? 'q' : 'search'
    const keyword = retry.searchParams.get(key), candidate = originalData.search_correction_candidate
    const rows = storyRows(retry,originalData)
    if (!keyword || !rows || rows.length || originalData.pagination?.has_more === true ||
        typeof candidate !== 'string' || !candidate.trim() || candidate.length > 120 || /[\r\n\p{Cc}]/u.test(candidate) || compact(candidate) === compact(keyword)) return null
    if (retry.pathname === '/api/discover-search') {
      const keys=['readers','pages','stories','other_language_stories','pdfs','posts']
      if (!['all','stories'].includes(originalData.type) || !Array.isArray(originalData.results) || originalData.results.length ||
          !keys.every(k=>Array.isArray(originalData.sections?.[k])&&!originalData.sections[k].length)) return null
    }
    retry.searchParams.delete('search_submit')
    retry.searchParams.set(key,candidate)
    // Same verification GET: no extra learning endpoint or network request.
    // Server independently re-derives and verifies this untrusted hint.
    if (keyword.length <= 120 && !/[\r\n\p{Cc}]/u.test(keyword)) {
      retry.searchParams.set('search_learn_from', keyword)
    }
    const response=await fetchImpl(retry.toString(),{...fetchOptions,method:'GET'})
    if (!response.ok || fetchOptions.signal?.aborted) return null
    const data=await response.json()
    if (data?.ok !== true || fetchOptions.signal?.aborted) return null
    // Require a title match in the original language/scope, not merely metadata.
    if (!storyRows(retry,data)?.some(row=>row?.id && compact(row.title)===compact(candidate))) return null
    // Caller may offer a verified suggestion or switch query AND pagination to
    // this correction. Never reuse corrected cursor with the original query.
    return { correction:candidate, data, url:retry.toString() }
  } catch { return null }
}
