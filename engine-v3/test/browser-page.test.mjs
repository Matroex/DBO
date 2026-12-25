import test from 'node:test';
import assert from 'node:assert/strict';
import {isolatedPage} from './browser-page.mjs';

// Samo zawieszenie jest losowe (ok. 1 na 100 w CI), więc pilnujemy tego, co mu zapobiega.
test('isolatedPage zakłada trasę na kontekście, zanim otworzy kartę',async()=>{
 const calls=[],page={};
 const context={route:async()=>{calls.push('context.route');},newPage:async()=>{calls.push('context.newPage');return page;}};
 assert.equal(await isolatedPage({newContext:async()=>context}),page);
 assert.deepEqual(calls,['context.route','context.newPage']);
});
