import test from 'node:test';
import assert from 'node:assert/strict';
import {loadWorldSettings,saveWorldSettings,validateWorldSettings} from '../src/battle/world-settings.mjs';
test('settings defaults are isolated and strict validation rejects invalid values',async()=>{
 const c={query:async()=>({rows:[]})};
 const a=await loadWorldSettings(c,'x');a.beans.red=false;
 const b=await loadWorldSettings(c,'x');assert.deepEqual(b.beans,{red:true,redAt:50,blue:true,blueAt:40,green:false,greenMinutes:10});
 assert.throws(()=>validateWorldSettings({...b,beans:{...b.beans,redAt:101}}));
 assert.throws(()=>validateWorldSettings({...b,waveEnabled:'true'}));
 assert.throws(()=>validateWorldSettings({...b,beans:{...b.beans,greenMinutes:0}}));
 let saved;const db={query:async(sql,args)=>{if(sql.startsWith('INSERT'))saved=JSON.parse(args[1]);return {rowCount:1,rows:sql.includes('character_techniques')?[{}]:[]};}};
 b.waveEnabled=true;b.beans.red=true;await saveWorldSettings(db,'x',b);assert.deepEqual(saved,b);
});

test('unlocked original technique starts enabled when the player has no saved preferences',async()=>{
 const c={query:async sql=>sql.includes('character_techniques')?{rowCount:1,rows:[{}]}:{rows:[]}};
 assert.equal((await loadWorldSettings(c,'x')).waveEnabled,true);
});
