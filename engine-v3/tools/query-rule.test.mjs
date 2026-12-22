import test from 'node:test';
import assert from 'node:assert/strict';
import {Linter} from 'eslint';
import {queryHandled} from './query-rule.mjs';

const errors=code=>new Linter().verify(code,{plugins:{local:{rules:{'query-handled':queryHandled}}},rules:{'local/query-handled':'error'}}).map(message=>message.message);

test('a discarded database query is reported in every form',()=>{
 for(const code of [
  'pool.query(1)','pool?.query(1)','void client.query(1)','client.query(1).then(f)','client.query(1).finally(f)',
  'client.query(1).then(f).finally(g)','flag&&client.query(1)','flag?client.query(1):null','a(),client.query(1),b()',
  '[1].forEach(()=>client.query(1))','setInterval(()=>pool.query(1),5)','server.on("close",()=>pool.query(1))',
  'client.query(1).catch()',
 ])assert.equal(errors(code).length,1,code);
});

test('a handled, awaited or passed on query is allowed',()=>{
 for(const code of [
  'async function f(){await pool.query(1)}','async function f(){return pool.query(1)}','const p=pool.query(1)',
  'void pool.query(1).catch(f)','pool.query(1).then(f,g)','pool.query(1).then(f).catch(g)','pool.query(1).catch(f).finally(g)',
  'Promise.all([pool.query(1)])','ids.map(id=>pool.query(id))','const run=()=>pool.query(1)',
  'async function f(){flag&&await pool.query(1)}','url.query',
 ])assert.deepEqual(errors(code),[],code);
});
