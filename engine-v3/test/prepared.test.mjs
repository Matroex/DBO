import test from 'node:test';
import assert from 'node:assert/strict';
import {namedQuery} from '../src/db/prepared.mjs';
test('zapytania z parametrami dostają stałą nazwę, pozostałe idą bez zmian',()=>{
 const seen=[],query=namedQuery(function(text,values){seen.push(text);return values;},1);
 query('SELECT $1',[1]);query('SELECT $1',[2]);query('BEGIN');query('SELECT $1,$2',[1,2]);
 assert.equal(seen[0].name,'q0');assert.equal(seen[1].name,'q0');assert.deepEqual(seen[1].values,[2]);
 assert.equal(seen[2],'BEGIN');assert.equal(seen[3],'SELECT $1,$2');
});
