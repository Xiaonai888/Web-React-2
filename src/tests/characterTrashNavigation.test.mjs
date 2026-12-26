import test from 'node:test'
import assert from 'node:assert/strict'
import {characterMenuPath,characterTrashPath,characterMenuActive,characterTrashBack} from '../services/characterTrashNavigation.mjs'
test('menu and trash paths are distinct',()=>assert.notEqual(characterMenuPath,characterTrashPath))
test('menu stays active in trash',()=>{assert.equal(characterMenuActive(characterMenuPath),true);assert.equal(characterMenuActive(characterTrashPath),true)})
test('other paths do not activate menu',()=>assert.equal(characterMenuActive(characterMenuPath+'/other'),false))
test('back from trash returns to menu',()=>assert.equal(characterTrashBack(characterTrashPath),characterMenuPath))
test('back from menu returns to characters',()=>assert.equal(characterTrashBack(characterMenuPath),'/author/page/character-registration'))
