import test from 'node:test'
import assert from 'node:assert/strict'
import { parseReceiptText, normalizeReceiptDigits } from '../src/services/payment-receipt/receiptParser.js'
import { validateReceiptImage } from '../src/services/payment-receipt/receiptImage.js'
import { scanReceiptLocally } from '../src/services/payment-receipt/receiptOcr.js'
import { submitPaymentReceipt } from '../src/services/payment-receipt/receiptSubmission.js'
const base = 'Sender: RA LEYLEY\nTransaction ID: 000123456\nAmount: USD 10.25'
test('explicit fields; preserve leading zeros and integer minor units', () => { const r = parseReceiptText(base); assert.equal(r.fields.transactionId,'000123456'); assert.equal(r.fields.amountMinor,1025); assert.equal(r.fields.senderName,'RA LEYLEY'); assert.equal(r.status,'extracted'); assert.equal(r.trusted,false) })
test('Khmer digits and KHR', () => { assert.equal(normalizeReceiptDigits('០១២៣៤៥៦៧៨៩'),'0123456789'); assert.equal(parseReceiptText('Amount: ៛ ១២,០០០').fields.amountMinor,12000) })
test('reference is not transaction ID', () => { const r = parseReceiptText('Reference: 000123456'); assert.equal(r.fields.transactionId,null); assert.equal(r.fields.reference,'000123456'); assert.equal(r.status,'needs_review') })
test('conflicting IDs are ambiguous', () => { const r = parseReceiptText(base+'\nTransaction ID: 999999'); assert.equal(r.fields.transactionId,null); assert.ok(r.warnings.includes('AMBIGUOUS_transactionId')) })
test('bare or malformed amounts are not guessed', () => { for (const s of ['10.00','$ 1,2.00','USD 10 KHR','KHR 12.50']) assert.equal(parseReceiptText('Amount: '+s).fields.amountMinor,null) })
test('next-line values supported', () => { const r = parseReceiptText('Sender:\nDARA SOK\nTransaction ID:\nAB12345\nAmount:\n$20'); assert.equal(r.fields.senderName,'DARA SOK'); assert.equal(r.fields.amountMinor,2000) })
test('another label is not a value', () => { assert.equal(parseReceiptText('Sender:\nAmount: $10').fields.senderName,null) })
test('non-image rejected before browser decode', async () => { await assert.rejects(validateReceiptImage(new Blob(['not an image at all'],{type:'image/png'})), /RECEIPT_INVALID_IMAGE/) })
test('OCR unavailable is review, not rejection', async () => { assert.equal((await scanReceiptLocally(new Blob())).status,'needs_review') })
test('no API adapter means no upload', async () => { await assert.rejects(submitPaymentReceipt({conversationId:'1',submissionId:'1'}), /RECEIPT_API_NOT_READY/) })
