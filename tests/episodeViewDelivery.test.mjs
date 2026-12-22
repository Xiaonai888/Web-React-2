import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises'
const m=await import('data:text/javascript;base64,'+Buffer.from(await readFile(new URL('../src/utils/episodeViewDelivery.js',import.meta.url))).toString('base64'))
const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`
const store=()=>{let v;return {getItem:()=>v,setItem:(_,x)=>v=x}}
test('scoped, deduplicated, acknowledged',()=>{const s=store();for(let i=0;i<2;i++)m.rememberDelivery(id(1),id(2),id(3),'fast',id(4),s,100);assert.equal(m.pendingDelivery(id(9),id(2),id(3),s,101),null);assert.equal(m.pendingDelivery(id(1),id(2),id(3),s,101).eventId,id(4));m.acknowledgeDelivery(id(1),id(4),s,102);assert.equal(m.pendingDelivery(id(1),id(2),id(3),s,103),null)})
test('expires after one day',()=>{const s=store();m.rememberDelivery(id(1),id(2),id(3),'qualified',id(4),s,100);assert.equal(m.pendingDelivery(id(1),id(2),id(3),s,86400100),null)})
test('storage failure does not break reader',()=>{const s={getItem(){throw Error()},setItem(){throw Error()}};m.rememberDelivery(id(1),id(2),id(3),'fast',id(4),s,100);assert.equal(m.pendingDelivery(id(1),id(2),id(3),s,101),null)})
