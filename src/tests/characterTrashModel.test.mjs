import test from 'node:test'
import assert from 'node:assert/strict'
import { validateTrashPage,trashAction } from '../services/characterTrashModel.mjs'
const id='00000000-0000-0000-0000-000000000001', date='2026-12-26T00:00:00.123456Z'
test('preserves deletion generation precision',()=>assert.equal(trashAction(id,'restore',date).body.deleted_at,date))
test('hide route',()=>assert.equal(trashAction(id,'hide',date).path,`/trash/${id}/hide`))
test('rejects invalid operation',()=>assert.throws(()=>trashAction(id,'delete',date)))
test('bounded list',()=>assert.throws(()=>validateTrashPage({ok:true,items:Array(21),has_more:false})))
test('empty list',()=>assert.deepEqual(validateTrashPage({ok:true,items:[],has_more:false}).items,[]))
