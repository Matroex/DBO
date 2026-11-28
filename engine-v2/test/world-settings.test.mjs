import test from 'node:test';
import assert from 'node:assert/strict';
import {loadWorldSettings,saveWorldSettings,validateWorldSettings} from '../src/battle/world-settings.mjs';
test('settings defaults are isolated and strict validation rejects invalid values',async()=>{
 const c={query:async()=>({rows:[]})};
 const a=await loadWorldSettings(c,'x');a.beans.red=true;
 const b=await loadWorldSettings(c,'x');assert.equal(b.beans.red,false);
 assert.throws(()=>validateWorldSettings({...b,beans:{...b.beans,redAt:101}}));
 assert.throws(()=>validateWorldSettings({...b,waveEnabled:'true'}));
 assert.throws(()=>validateWorldSettings({...b,beans:{...b.beans,greenMinutes:0}}));
 let saved;const db={query:async(sql,args)=>{if(sql.startsWith('INSERT'))saved=JSON.parse(args[1]);return {rowCount:1,rows:[]};}};
 b.waveEnabled=true;b.beans.red=true;await saveWorldSettings(db,'x',b);assert.deepEqual(saved,b);
});
