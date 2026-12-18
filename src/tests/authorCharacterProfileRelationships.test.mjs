import test from 'node:test'
import assert from 'node:assert/strict'
import { PROFILE_RELATIONSHIP_LIMITS as LIMIT, normalizeProfileRelationship, normalizeProfileRelationships, upsertProfileRelationship, removeProfileRelationship, profileRelationshipFields, profileRelationshipDraftFields } from '../utils/authorCharacterProfileRelationships.mjs'
const id='11111111-1111-4111-8111-111111111111'
const id2='22222222-2222-4222-8222-222222222222'
const target='33333333-3333-4333-8333-333333333333'
const source='44444444-4444-4444-8444-444444444444'
const manual={id,target_character_id:null,target_name:' Anna ',relationship_type:' Sister ',description:' close ',reverse_type:null}
const linked={id:id2,target_character_id:target,target_name:'Leo',relationship_type:'Son',description:'',reverse_type:'Father'}
const expectCode=(fn,code)=>assert.throws(fn,error=>error.code===code)
test('manual entry remains free text with no implicit link and trimmed presentation',()=>{
  assert.deepEqual(normalizeProfileRelationship(manual),{id,target_character_id:null,target_name:'Anna',relationship_type:'Sister',description:'close',reverse_type:null})
})
test('registered target can specify explicitly chosen reverse relationship type',()=>{
  assert.deepEqual(normalizeProfileRelationship(linked,{sourceId:source}),linked)
})
test('manual entry cannot request automatic reverse relationship',()=>{
  expectCode(()=>normalizeProfileRelationship({...manual,reverse_type:'Brother'}),'PROFILE_RELATIONSHIP_REVERSE_REQUIRES_TARGET')
})
test('self-link and malformed target IDs are rejected',()=>{
  expectCode(()=>normalizeProfileRelationship(linked,{sourceId:target}),'PROFILE_RELATIONSHIP_SELF_TARGET')
  expectCode(()=>normalizeProfileRelationship({...linked,target_character_id:'fake'}),'PROFILE_RELATIONSHIP_INVALID_TARGET')
})
test('duplicate IDs and duplicate same person/type are rejected',()=>{
  expectCode(()=>normalizeProfileRelationships([manual,manual]),'PROFILE_RELATIONSHIP_DUPLICATE_ID')
  expectCode(()=>normalizeProfileRelationships([manual,{...manual,id:id2,target_name:'ANNA',relationship_type:'sister'}]),'PROFILE_RELATIONSHIP_DUPLICATE')
})
test('same names on different registered characters are distinct',()=>{
  assert.equal(normalizeProfileRelationships([{...linked,id,target_character_id:source},{...linked,id:id2}]).length,2)
})
test('same character can have different relationship types',()=>{
  assert.equal(normalizeProfileRelationships([manual,{...manual,id:id2,relationship_type:'Best Friend'}]).length,2)
})
test('manual name and registered target never merge by name',()=>{
  assert.equal(normalizeProfileRelationships([manual,{...linked,target_name:'Anna',relationship_type:'Sister'}]).length,2)
})
test('upsert and delete return new arrays; original entries are unchanged',()=>{
  const start=normalizeProfileRelationships([manual]);const original=structuredClone(start)
  const updated=upsertProfileRelationship(start,{...manual,description:'new'})
  const added=upsertProfileRelationship(updated,linked)
  assert.deepEqual(start,original)
  assert.equal(updated[0].description,'new')
  assert.equal(added.length,2)
  assert.deepEqual(removeProfileRelationship(added,id),[linked])
})
test('legacy draft fields are omitted; explicit empty list is retained',()=>{
  assert.deepEqual(profileRelationshipFields({relationships:'Original notes'}),{})
  assert.deepEqual(profileRelationshipFields({relationships:'Original notes',profile_relationships:undefined}),{})
  assert.deepEqual(profileRelationshipFields({relationships:'Original notes',profile_relationships:[]}),{profile_relationships:[]})
  assert.deepEqual(profileRelationshipFields({relationships:'Original notes',profile_relationships:[linked]}),{profile_relationships:[linked]})
})
test('bad list is refused rather than silently replacing prior records',()=>{
  expectCode(()=>profileRelationshipFields({profile_relationships:null}),'PROFILE_RELATIONSHIP_LIMIT')
  expectCode(()=>normalizeProfileRelationships(Array(LIMIT.count+1).fill(manual)),'PROFILE_RELATIONSHIP_LIMIT')
})
test('unicode, length, required fields and empty reverse type are checked',()=>{
  assert.equal(normalizeProfileRelationship({...manual,target_name:'😀'.repeat(LIMIT.name)}).target_name,'😀'.repeat(LIMIT.name))
  expectCode(()=>normalizeProfileRelationship({...manual,target_name:'😀'.repeat(LIMIT.name+1)}),'PROFILE_RELATIONSHIP_INVALID_NAME')
  expectCode(()=>normalizeProfileRelationship({...manual,relationship_type:' '}),'PROFILE_RELATIONSHIP_INVALID_TYPE')
  expectCode(()=>normalizeProfileRelationship({...linked,reverse_type:' '}),'PROFILE_RELATIONSHIP_INVALID_REVERSE')
  expectCode(()=>normalizeProfileRelationship({...manual,description:'a'.repeat(LIMIT.description+1)}),'PROFILE_RELATIONSHIP_INVALID_DESCRIPTION')
})

test('unmodified loaded data is omitted from writes; explicit edits preserve version without refreshing',()=>{
  assert.deepEqual(profileRelationshipDraftFields({profile_relationships:[linked]}),{})
  assert.deepEqual(profileRelationshipDraftFields({profile_relationships:[],profile_relationships_changed:true,profile_relationships_expected_updated_at:'2026-12-18T00:00:00.123456Z'}),{profile_relationships:[],profile_relationships_changed:true,profile_relationships_expected_updated_at:'2026-12-18T00:00:00.123456Z'})
  expectCode(()=>profileRelationshipDraftFields({profile_relationships_changed:true}),'PROFILE_RELATIONSHIP_INVALID_DRAFT')
})
