import test from 'node:test';
import assert from 'node:assert/strict';
import {unlockQuestTechnique} from '../src/character/technique-catalog.mjs';
const def={id:'dzialo_ki',name:'Działo KI',cost:1,baseDamage:1};
const client=raceId=>({async query(sql,p){
 if(sql.includes('FROM content_definitions'))return {rows:[{data:def}]};
 if(sql.includes('FROM character_techniques'))return {rows:[]};
 if(sql.includes('FROM characters'))return {rows:[{race_id:raceId}]};
 return {rowCount:1};
}});
test('Działo KI trafia do Demona Mrozu (race_id demon-mrozu), nie do starego klucza',async()=>{
 assert.equal((await unlockQuestTechnique(client('demon-mrozu'),{characterId:1,revisionId:1,techniqueId:'dzialo_ki',amount:1})).unlocked,true);
 assert.equal((await unlockQuestTechnique(client('frostDemon'),{characterId:1,revisionId:1,techniqueId:'dzialo_ki',amount:1})).unlocked,false);
});
