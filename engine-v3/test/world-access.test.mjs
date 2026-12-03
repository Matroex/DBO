import test from 'node:test';
import assert from 'node:assert/strict';
import {requireEncounterAccess,setVerifiedWorldLocation} from '../src/battle/world-access.mjs';
test('access requires verified map and encounter zone',async()=>{
 const e={mapId:'forest',mode:'mob'};
 for(const rows of [[],[{map_id:'mountain',encounter_zone:'mob'}],[{map_id:'forest',encounter_zone:'boss'}]])await assert.rejects(requireEncounterAccess({query:async()=>({rows})},'id',e),/encounter_access_denied/);
 await requireEncounterAccess({query:async()=>({rows:[{map_id:'forest',encounter_zone:'mob'}]})},'id',e);
 let writes=0;
 const c={query:async(sql)=>{if(sql.startsWith('INSERT'))writes++;return {rowCount:1};}};
 await assert.rejects(setVerifiedWorldLocation(c,'id',{mapId:'forest',zone:'mob'}),/Battle still running/);
 assert.equal(writes,0);
});
