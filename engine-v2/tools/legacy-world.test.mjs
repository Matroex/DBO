import test from 'node:test';
import assert from 'node:assert/strict';
import {legacyWorld,worldKeys as k} from '../tools/legacy-world.mjs';
const progress={techniques:[{id:'wave'}]};
test('absent world data preserves the legacy starter and absent settings',()=>{
 assert.deepEqual(legacyWorld({},progress),{position:{mapId:'laguna',x:720,y:550.4},settings:null});
});
test('legacy preferences retain enabled owned technique and original defaults',()=>{
 const result=legacyWorld({[k.pve]:'{"techniques":["wave"]}'},progress);
 assert.deepEqual(result.settings,{waveEnabled:true,techniqueId:'wave',beans:{red:true,redAt:50,blue:true,blueAt:40,green:false,greenMinutes:10}});
});
test('unknown techniques, invalid thresholds and unknown settings cannot be silently imported',()=>{
 for(const p of [{techniques:['locked']},{techniques:['wave','wave']},{redAt:101},{greenMinutes:7},{unknown:true}])assert.throws(()=>legacyWorld({[k.pve]:JSON.stringify(p)},progress),/legacy_pve_/);
});
