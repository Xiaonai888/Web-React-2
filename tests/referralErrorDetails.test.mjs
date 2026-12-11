import test from 'node:test'
import assert from 'node:assert/strict'
import {referralErrorDetails} from '../src/utils/referralErrorDetails.js'
test('eligibility 403 preserves code and requires account action, not retry',()=>{
  const issue=referralErrorDetails({code:'REFERRAL_ACCOUNT_NOT_ELIGIBLE'})
  assert.equal(issue.code,'REFERRAL_ACCOUNT_NOT_ELIGIBLE')
  assert.equal(issue.retryable,false)
  assert.match(issue.message,/active and have a verified email/)
})
test('supports Khmer',()=>assert.match(referralErrorDetails('REFERRAL_ACCOUNT_NOT_ELIGIBLE','km').message,/អ៊ីមែល/))
test('preserves safe local validation codes',()=>assert.equal(referralErrorDetails(new Error('REFERRAL_INVALID_DATABASE_RESPONSE')).code,'REFERRAL_INVALID_DATABASE_RESPONSE'))
test('disabled or invalid conversion rate does not ask to retry',()=>{for(const code of ['REFERRAL_DISABLED','REFERRAL_NOT_READY','REFERRAL_INVALID_CONVERSION_RATE'])assert.equal(referralErrorDetails(code).retryable,false)})
test('temporary errors allow manual retry',()=>{for(const code of ['REFERRAL_RATE_LIMITED','REFERRAL_OPERATION_FAILED'])assert.equal(referralErrorDetails(code).retryable,true)})
test('does not expose raw messages or private data',()=>{const d=referralErrorDetails({code:'SECRET_VALUE',message:'postgres private details'});assert.equal(d.code,'REQUEST_FAILED');assert.ok(!d.message.includes('postgres'))})
