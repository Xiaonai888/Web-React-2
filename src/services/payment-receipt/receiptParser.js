// OCR output is a hint, never evidence of a completed bank payment.
const KHMER_DIGITS = '០១២៣៤៥៦៧៨៩'
export const normalizeReceiptDigits = value => String(value ?? '').replace(/[០-៩]/gu, c => String(KHMER_DIGITS.indexOf(c)))
const LABELS = {
  transactionId: /^(?:transaction\s*(?:id|no\.?|number)|txn\s*(?:id|no\.?)|លេខប្រតិបត្តិការ)\s*[:：#-]?\s*(.*)$/iu,
  reference: /^(?:reference(?:\s*(?:id|no\.?|number))?|ref\.?\s*(?:no\.?|id)?|លេខយោង)\s*[:：#-]?\s*(.*)$/iu,
  senderName: /^(?:sender(?:\s*name)?|from(?:\s*account)?|payer(?:\s*name)?|ឈ្មោះអ្នកផ្ញើ|អ្នកផ្ញើ)\s*[:：-]?\s*(.*)$/iu,
  receiverName: /^(?:recipient(?:\s*name)?|receiver(?:\s*name)?|to(?:\s*account)?|អ្នកទទួល|ឈ្មោះអ្នកទទួល)\s*[:：-]?\s*(.*)$/iu,
  amount: /^(?:transfer\s*amount|payment\s*amount|amount|ចំនួនទឹកប្រាក់|ទឹកប្រាក់)\s*[:：-]?\s*(.*)$/iu,
  paymentTime: /^(?:transaction\s*(?:date|time)|date\s*(?:&|and|\/)\s*time|date|time|កាលបរិច្ឆេទ|ម៉ោង)\s*[:：-]?\s*(.*)$/iu,
}
const isLabel = line => Object.values(LABELS).some(re => re.test(line))
const clean = (value, max = 160) => String(value ?? '').trim().slice(0, max)
function field(lines, label) {
  const found = []
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(label)
    if (!m) continue
    const next = lines[i + 1]
    const value = m[1].trim() || (next && !isLabel(next) ? next : '')
    if (value) found.push(value)
  }
  const unique = [...new Set(found)]
  return { value: unique.length === 1 ? unique[0] : null, ambiguous: unique.length > 1 }
}
function identifier(s) {
  const v = clean(s, 128)
  return /^[A-Za-z0-9][A-Za-z0-9._/-]{4,127}$/.test(v) ? v : null
}
function name(s) {
  const v = clean(s)
  return /\p{L}/u.test(v) && !/\p{N}/u.test(v) ? v : null
}
function money(s) {
  // Do not infer currency from a bare number. Do not guess malformed separators.
  const m = clean(s).match(/^(?:(USD|KHR|\$|៛)\s*)?((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?)\s*(USD|KHR|\$|៛)?$/iu)
  if (!m) return null
  const currencyOf = v => /^(USD|\$)$/i.test(v ?? '') ? 'USD' : /^(KHR|៛)$/i.test(v ?? '') ? 'KHR' : null
  const a = currencyOf(m[1]), b = currencyOf(m[3]); const currency = a || b
  if (!currency || (a && b && a !== b)) return null
  const [whole, decimal = ''] = m[2].replaceAll(',', '').split('.')
  if (currency === 'KHR' && decimal && /[1-9]/.test(decimal)) return null
  const minor = Number(whole) * (currency === 'USD' ? 100 : 1) + (currency === 'USD' ? Number(decimal.padEnd(2, '0')) : 0)
  if (!Number.isSafeInteger(minor) || minor <= 0) return null
  return { amountMinor: minor, currency }
}
export function parseReceiptText(rawText) {
  const lines = normalizeReceiptDigits(String(rawText ?? '').slice(0, 20000)).normalize('NFKC').split(/\r?\n/).map(s => s.trim()).filter(Boolean)
  const values = Object.fromEntries(Object.entries(LABELS).map(([key, re]) => [key, field(lines, re)]))
  const parsedMoney = money(values.amount.value)
  const fields = {
    transactionId: identifier(values.transactionId.value),
    reference: identifier(values.reference.value),
    senderName: name(values.senderName.value),
    receiverName: name(values.receiverName.value),
    amountMinor: parsedMoney?.amountMinor ?? null,
    currency: parsedMoney?.currency ?? null,
    paymentTime: clean(values.paymentTime.value) || null,
  }
  const warnings = Object.entries(values).filter(([, v]) => v.ambiguous).map(([key]) => `AMBIGUOUS_${key}`)
  for (const key of ['transactionId', 'senderName', 'amountMinor', 'currency']) if (fields[key] == null) warnings.push(`MISSING_${key}`)
  return { fields, warnings, status: warnings.length ? 'needs_review' : 'extracted', trusted: false }
}
