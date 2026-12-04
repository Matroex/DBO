import test from 'node:test';
import assert from 'node:assert/strict';
import {CharacterService} from '../src/character/service.mjs';

const account='11111111-1111-4111-8111-111111111111',id='22222222-2222-4222-8222-222222222222';
const fake=({found=true,leads=false}={})=>{
 const log=[];
 const db={query:async sql=>{
  log.push(sql);
  if(sql.startsWith('SELECT name'))return {rows:found?[{name:'Goku'}]:[]};
  if(sql.includes('g.leader_id=$1'))return {rowCount:leads?1:0,rows:[]};
  return {rows:[],rowCount:0};
 },release(){}};
 return {log,service:new CharacterService({connect:async()=>db})};
};
const unowns=log=>log.some(sql=>sql.startsWith('UPDATE characters SET account_id=NULL'));

test('removal needs the exact name, ownership and no guild to lead',async()=>{
 for(const [options,name,error] of [[{},'goku','name_mismatch'],[{found:false},'Goku','not_found'],[{leads:true},'Goku','guild_leader']]){
  const {log,service}=fake(options);
  await assert.rejects(service.remove(account,id,name),{message:error});
  assert.equal(unowns(log),false);
  assert.equal(log.at(-1),'ROLLBACK');
 }
});

test('removal detaches the character and never deletes its row',async()=>{
 const {log,service}=fake();
 assert.deepEqual(await service.remove(account,id,'Goku'),{deleted:true});
 assert.equal(unowns(log),true);
 assert.ok(log.includes('DELETE FROM character_avatars WHERE character_id=$1'));
 assert.equal(log.at(-1),'COMMIT');
 assert.equal(log.some(sql=>/DELETE FROM characters/.test(sql)),false);
});
