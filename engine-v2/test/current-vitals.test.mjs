import test from 'node:test';
import assert from 'node:assert/strict';
import {restoreVitals,saveVitals} from '../src/character/current-vitals.mjs';
test('persisted damage survives next battle and maxima clamp',async()=>{
 let args;const c={query:async(sql,p)=>{args=p;return {rows:[{hp:'75.5',ki:'600'}]};}};
 const h={hp:300,ki:500,maxHp:300,maxKi:500};
 await restoreVitals(c,'hero',h);assert.equal(h.hp,75.5);assert.equal(h.ki,500);
 await saveVitals(c,'hero',h);assert.deepEqual(args,['hero',75.5,500]);
 await assert.rejects(saveVitals(c,'hero',{...h,hp:NaN}));
});
