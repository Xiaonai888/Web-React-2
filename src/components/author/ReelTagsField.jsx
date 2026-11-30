import { Copy, X } from 'lucide-react'

export const MAX_REEL_TAG_CHARACTERS = 500

export function mergeReelTags(tags, draft = '') {
  const next = []
  const seen = new Set()
  const values = [...(Array.isArray(tags) ? tags : []), ...String(draft || '').split(',')]
  for (const value of values) {
    const tag = String(value || '').trim().replace(/^#+/, '').trim()
    const key = tag.replace(/\s+/g, '-').toLowerCase()
    if (!key || seen.has(key)) continue
    seen.add(key)
    next.push(tag)
  }
  return next
}

export function countReelTagCharacters(tags) {
  const values = Array.isArray(tags) ? tags : []
  return Math.max(values.join(', ').length, values.map(tag => tag.replace(/\s+/g, '-').toLowerCase()).join(', ').length)
}

export default function ReelTagsField({
  tags = [],
  draft = '',
  onTagsChange,
  onDraftChange,
  disabled = false,
  t,
}) {
  const chips = Array.isArray(tags) ? tags : []
  const totalChars = countReelTagCharacters(mergeReelTags(chips, draft))
  const overLimit = totalChars > MAX_REEL_TAG_CHARACTERS
  const emitTags = next => { if (typeof onTagsChange === 'function') onTagsChange(next) }
  const emitDraft = next => { if (typeof onDraftChange === 'function') onDraftChange(next) }

  const onInput = value => {
    if (!value.includes(',') || countReelTagCharacters(mergeReelTags(chips, value)) > MAX_REEL_TAG_CHARACTERS) {
      emitDraft(value)
      return
    }
    const parts = value.split(',')
    emitTags(mergeReelTags(chips, parts.slice(0, -1).join(',')))
    emitDraft(parts.at(-1))
  }

  const commit = () => {
    const next = mergeReelTags(chips, draft)
    if (countReelTagCharacters(next) > MAX_REEL_TAG_CHARACTERS) return
    emitTags(next)
    emitDraft('')
  }

  const iconStyle = 'rounded-md p-1.5 text-[var(--shadow-text-secondary)] hover:bg-[var(--shadow-bg-hover)] disabled:opacity-50'

  return (
    <section className="space-y-2">
      <label htmlFor="shadow-reel-tags" className="block text-[13px] font-semibold text-[var(--shadow-text-primary)]">
        {t('authorReelAdd.tags')}
      </label>
      <p className="text-xs leading-5 text-[var(--shadow-text-secondary)]">{t('authorReelAdd.tagsHelp')}</p>
      <div className="flex min-h-[120px] flex-wrap content-start items-start gap-1.5 rounded-lg border border-[var(--shadow-border)] bg-[var(--shadow-input-bg)] p-2.5 focus-within:border-[var(--shadow-border-strong)]">
        {chips.map((tag, index) => (
          <span key={`${tag}-${index}`} className="inline-flex max-w-full items-center gap-1 rounded-md bg-[var(--shadow-bg-soft)] px-2 py-1 text-[11px] leading-4 text-[var(--shadow-text-primary)]">
            <span className="truncate" title={tag}>{tag}</span>
            <button
              type="button"
              disabled={disabled}
              onClick={() => emitTags(chips.filter((_, i) => i !== index))}
              aria-label={t('authorReelAdd.removeTag', { tag })}
              className="rounded-full hover:opacity-60 disabled:opacity-50"
            ><X size={13} aria-hidden="true" /></button>
          </span>
        ))}
        <input
          id="shadow-reel-tags"
          value={draft}
          disabled={disabled}
          aria-invalid={overLimit}
          onChange={event => onInput(event.target.value)}
          onKeyDown={event => {
            if (event.nativeEvent.isComposing) return
            if (event.key === 'Enter' || event.key === ',') {
              event.preventDefault()
              commit()
            } else if (event.key === 'Backspace' && !draft && chips.length) {
              emitTags(chips.slice(0, -1))
            }
          }}
          placeholder={!chips.length ? t('authorReelAdd.tagsPlaceholder') : ''}
          className="min-w-[140px] max-w-full flex-1 bg-transparent px-1 py-1 text-xs text-[var(--shadow-text-primary)] outline-none placeholder:text-[var(--shadow-placeholder)]"
        />
        <button
          type="button"
          disabled={disabled || (!chips.length && !draft)}
          title={t('authorReelAdd.copyTags')}
          aria-label={t('authorReelAdd.copyTags')}
          onClick={() => { if (navigator.clipboard?.writeText) void navigator.clipboard.writeText(mergeReelTags(chips, draft).join(', ')).catch(() => {}) }}
          className={iconStyle}
        ><Copy size={17} aria-hidden="true" /></button>
        <button
          type="button"
          disabled={disabled || (!chips.length && !draft)}
          title={t('authorReelAdd.clearTags')}
          aria-label={t('authorReelAdd.clearTags')}
          onClick={() => { emitTags([]); emitDraft('') }}
          className={iconStyle}
        ><X size={18} aria-hidden="true" /></button>
      </div>
      <div className="flex justify-between gap-3 text-[11px] text-[var(--shadow-text-tertiary)]">
        <span>{t('authorReelAdd.tagsPlaceholder')}</span>
        <span className={`shrink-0 tabular-nums ${overLimit ? 'text-[var(--shadow-danger)]' : ''}`}>{totalChars}/{MAX_REEL_TAG_CHARACTERS}</span>
      </div>
      <p className={`text-[11px] leading-5 ${overLimit ? 'text-[var(--shadow-danger)]' : 'text-[var(--shadow-text-secondary)]'}`} role={overLimit ? 'alert' : undefined}>{t('authorReelAdd.tagsChars')}</p>
    </section>
  )
}
