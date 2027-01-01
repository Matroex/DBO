import test from 'node:test';
import assert from 'node:assert/strict';
import {Linter} from 'eslint';
import {ownKey} from './own-key-rule.mjs';

const errors=code=>new Linter().verify(code,{plugins:{local:{rules:{'own-key':ownKey}}},rules:{'local/own-key':'error'}}).map(message=>message.message);

test('a defaulted read of a plain object by id is reported',()=>{
 for(const code of [
  // The line from PR 199: a medal with id 'constructor' got tier 0 inserted (23514).
  'if(tier<=(counter.held?.[m.id]??0));','levels[b.id]??0','levels?.[b.id]||0','prices[row.definition_id]??0','names.get(1)[i.itemId]??null',
  'held[id]??0','levels[definitionId]||0','held[String(m.id)]??0','(occupants[p.id]??=[]).push(1)','h.loot[id]||=1',
 ])assert.equal(errors(code).length,1,code);
});

test('own-property checks, maps and other keys are allowed',()=>{
 for(const code of [
  'Object.hasOwn(held,m.id)?held[m.id]:0','held.get(m.id)??0','labels[kind]??kind','rows[0]??null','held[m.id]',
 ])assert.deepEqual(errors(code),[],code);
});
