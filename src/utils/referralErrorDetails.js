// Only show sanitized application codes. Never expose raw response bodies,
// credentials, SQL details or stack traces in reader-facing diagnostics.
const safeCode = /^(?:REFERRAL|SELLER|READER)_[A-Z0-9_]{1,90}$/
const permanent = new Set([
  'REFERRAL_ACCOUNT_NOT_ELIGIBLE', 'REFERRAL_NOT_READY', 'REFERRAL_DISABLED',
  'REFERRAL_INVALID_CONVERSION_RATE', 'REFERRAL_SESSION_CHANGED',
  'REFERRAL_INVALID_REQUEST', 'REFERRAL_CODE_INVALID', 'REFERRAL_SELF_BIND',
  'REFERRAL_ALREADY_BOUND', 'REFERRAL_BINDING_NOT_ELIGIBLE',
  'REFERRAL_EXPLICIT_CONSENT_REQUIRED', 'REFERRAL_REQUEST_CANCELED',
  'READER_SESSION_CHANGED', 'SELLER_NOT_READY', 'SELLER_DISABLED',
])
const descriptions = {
  REFERRAL_ACCOUNT_NOT_ELIGIBLE: [
    'Your account must be active and have a verified email to use this feature. Check your account status and email verification, then sign in again.',
    'គណនីត្រូវតែសកម្ម និងបានផ្ទៀងផ្ទាត់អ៊ីមែល ដើម្បីប្រើមុខងារនេះ។ សូមឆែកស្ថានភាពគណនី និងផ្ទៀងផ្ទាត់អ៊ីមែល រួចចូលគណនីឡើងវិញ។',
  ],
  REFERRAL_NOT_READY: ['This referral feature is not enabled or ready yet.', 'មុខងារ Referral នេះមិនទាន់បើក ឬមិនទាន់រួចរាល់។'],
  REFERRAL_DISABLED: ['The referral program is currently disabled.', 'កម្មវិធី Referral ត្រូវបានបិទនៅពេលនេះ។'],
  REFERRAL_INVALID_CONVERSION_RATE: ['The server has no valid diamond-to-USD conversion rate. Contact support.', 'Server មិនមានអត្រាបម្លែងពេជ្រទៅ USD ត្រឹមត្រូវ។ សូមទាក់ទងជំនួយ។'],
  REFERRAL_RATE_LIMITED: ['Too many requests. Wait a minute before retrying.', 'សំណើច្រើនពេក។ សូមរង់ចាំមួយនាទី មុនព្យាយាមម្តងទៀត។'],
  REFERRAL_SESSION_CHANGED: ['Your login session changed. Sign in again.', 'Session បានផ្លាស់ប្តូរ។ សូមចូលគណនីឡើងវិញ។'],
  READER_SESSION_CHANGED: ['Your login session changed. Sign in again.', 'Session បានផ្លាស់ប្តូរ។ សូមចូលគណនីឡើងវិញ។'],
  REFERRAL_INVALID_DATABASE_RESPONSE: ['The referral response is incomplete or has an unexpected format.', 'ទិន្នន័យ Referral មិនពេញលេញ ឬទម្រង់មិនត្រឹមត្រូវ។'],
  SELLER_INVALID_DATABASE_RESPONSE: ['The store income response is incomplete or has an unexpected format.', 'ទិន្នន័យចំណូលហាងមិនពេញលេញ ឬទម្រង់មិនត្រឹមត្រូវ។'],
  READER_WALLET_UNAVAILABLE: ['The reader wallet could not be loaded or validated.', 'មិនអាចទាញ ឬផ្ទៀងផ្ទាត់កាបូបអ្នកអានបាន។'],
  REFERRAL_CODE_INVALID: ['The referral code is invalid or its owner is not eligible.', 'កូដ Referral មិនត្រឹមត្រូវ ឬម្ចាស់កូដមិនមានសិទ្ធិ។'],
  REFERRAL_SELF_BIND: ['You cannot use your own referral code.', 'មិនអាចប្រើកូដ Referral របស់ខ្លួនឯងបានទេ។'],
  REFERRAL_ALREADY_BOUND: ['This account has already joined a referral.', 'គណនីនេះបានភ្ជាប់ Referral រួចហើយ។'],
  REFERRAL_BINDING_NOT_ELIGIBLE: ['This referral binding is not eligible under the program rules.', 'ការភ្ជាប់ Referral នេះមិនត្រូវតាមលក្ខខណ្ឌកម្មវិធី។'],
  REFERRAL_EXPLICIT_CONSENT_REQUIRED: ['Consent is required before joining a referral.', 'ត្រូវយល់ព្រមមុនភ្ជាប់ Referral។'],
  REFERRAL_INVALID_REQUEST: ['The request format is invalid. Contact support.', 'ទម្រង់សំណើមិនត្រឹមត្រូវ។ សូមទាក់ទងជំនួយ។'],
  REFERRAL_OPERATION_FAILED: ['The referral request failed. The API did not provide a more specific error code.', 'សំណើ Referral មិនជោគជ័យ។ API មិនបានផ្តល់ Error Code លម្អិតជាងនេះទេ។'],
  SELLER_OPERATION_FAILED: ['The store request failed. The API did not provide a more specific error code.', 'សំណើហាងមិនជោគជ័យ។ API មិនបានផ្តល់ Error Code លម្អិតជាងនេះទេ។'],
  REQUEST_FAILED: ['The request failed without a recognized error code. Check your connection and try again.', 'សំណើមិនជោគជ័យដោយគ្មាន Error Code ដែលស្គាល់។ សូមឆែកការតភ្ជាប់ និងព្យាយាមម្តងទៀត។'],
}
export function referralErrorDetails(error, locale = 'en') {
  const candidates = typeof error === 'string' ? [error] : [error?.code, error?.message]
  const code = candidates.find(v => typeof v === 'string' && safeCode.test(v)) || 'REQUEST_FAILED'
  const kh = locale === 'km'
  const message = descriptions[code]?.[kh ? 1 : 0] || (kh ? 'សំណើមិនជោគជ័យ។ សូមប្រើ Error Code ខាងក្រោមដើម្បីពិនិត្យបញ្ហា។' : 'The request failed. Use the error code below to diagnose the issue.')
  return { code, message, retryable: !permanent.has(code) }
}
