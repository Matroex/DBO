import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {randomUUID} from 'node:crypto';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {sendGmMail,gmMailCatalog,broadcastGmMail} from '../src/character/gm-mail.mjs';
import {characterInbox,markMailRead,claimMailAttachment,sendPlayerMail,deleteMail,mailThread,mailCounts} from '../src/character/mail.mjs';
import {guildInvites} from '../src/character/guild-invites.mjs';
const uuidSample='00000000-0000-4000-8000-000000000000';
import {publicCharacterProfile,publicGuild} from '../src/character/ranking-http.mjs';
import {characterFriends,changeFriend} from '../src/character/friends.mjs';
import {renameCharacter,renameInfo} from '../src/character/rename.mjs';
import {chooseTitle,activeTitle} from '../src/character/titles.mjs';
import {openUsableItem} from '../src/inventory/usable-items.mjs';
import {loadPlayerSnapshot} from '../src/battle/player-snapshot.mjs';
import {grantGmItem} from '../src/character/gm-items.mjs';
import {getGmHistory,getGmStats,setGmStat} from '../src/character/gm-stats.mjs';
import {getGmInventory,editGmInventory} from '../src/character/gm-inventory.mjs';
import {mailHandler} from '../src/character/mail-http.mjs';
test('GM mail authorization, private inbox and concurrent attachment claims',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const auth=new AuthService(pool),chars=new CharacterService(pool),suffix=Date.now().toString(36);
  const gm=await auth.register('mail_gm_'+suffix,'test-password'),player=await auth.register('mail_p_'+suffix,'test-password');
  const hero=await chars.create(player.id,{name:'Mail hero '+suffix,raceId:'saiyan'});
  const {rows:[def]}=await pool.query("SELECT d.definition_id,d.data FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE r.status='published' AND d.kind='item' AND d.data->>'stackable'='true' AND jsonb_array_length(d.data->'qualityIds')>0 ORDER BY d.definition_id LIMIT 1");
  assert.ok(def);
  const attachment={definitionId:def.definition_id,qualityId:def.data.qualityIds[0],quantity:3};
  const input={recipientId:hero.id,subject:'Nagroda testowa',body:'Wiadomość',attachment};
  await assert.rejects(sendGmMail(pool,player.id,input),/forbidden/);
  await assert.rejects(gmMailCatalog(pool,player.id,{kind:'characters',query:'Mail hero'}),/forbidden/);
  await pool.query("INSERT INTO account_roles(account_id,role) VALUES($1,'gm')",[gm.id]);
  const found=await gmMailCatalog(pool,gm.id,{kind:'characters',query:suffix});
  assert.ok(found.results.some(x=>x.id===hero.id&&x.name===hero.name));
  const catalog=await gmMailCatalog(pool,gm.id,{kind:'items',query:def.definition_id});
  assert.ok(catalog.results.some(x=>x.id===def.definition_id&&x.qualities.includes(attachment.qualityId)));
  await assert.rejects(gmMailCatalog(pool,gm.id,{kind:'characters',query:'a'}),/invalid_request/);
  await assert.rejects(sendGmMail(pool,gm.id,{...input,attachment:{...attachment,qualityId:'invalid'}}),/mail_invalid_attachment/);
  const mailOperation={...input,operationId:randomUUID()};
  const mailResults=await Promise.all([sendGmMail(pool,gm.id,mailOperation),sendGmMail(pool,gm.id,mailOperation)]);
  assert.equal(mailResults.filter(x=>x.replayed===true).length,1);
  const {message}=mailResults[0];
  assert.equal(mailResults[1].message.id,message.id);
  await assert.rejects(sendGmMail(pool,gm.id,{...mailOperation,subject:'Inny temat'}),/operation_conflict/);
  await assert.rejects(characterInbox(pool,gm.id,hero.id),/not_found/);
  await assert.rejects(markMailRead(pool,gm.id,hero.id,message.id),/not_found/);
  await assert.rejects(claimMailAttachment(pool,gm.id,hero.id,message.id),/not_found/);
  let inbox=await characterInbox(pool,player.id,hero.id);
  assert.equal(inbox.messages.length,1);assert.equal(inbox.messages[0].read_at,null);
  const first=await markMailRead(pool,player.id,hero.id,message.id);
  const second=await markMailRead(pool,player.id,hero.id,message.id);
  assert.deepEqual(first,second);
  const results=await Promise.all([claimMailAttachment(pool,player.id,hero.id,message.id),claimMailAttachment(pool,player.id,hero.id,message.id)]);
  assert.equal(results.filter(x=>x.replayed===true).length,1);
  const granted=results.find(x=>x.items).items;
  assert.equal(granted.length,1);assert.equal(granted[0].quantity,'3');
  inbox=await characterInbox(pool,player.id,hero.id);
  assert.ok(inbox.messages[0].claimed_at);
  assert.equal((await pool.query("SELECT count(*)::text AS n FROM admin_audit WHERE actor_id=$1 AND action='character.mail.send' AND target_id=$2",[gm.id,hero.id])).rows[0].n,'1');
  const direct={recipientId:hero.id,...attachment};
  await assert.rejects(grantGmItem(pool,player.id,direct),/forbidden/);
  await assert.rejects(grantGmItem(pool,gm.id,{...direct,qualityId:'invalid'}),/Invalid item definition or quality/);
  const grantOperation={...direct,operationId:randomUUID()};
  const grantResults=await Promise.all([grantGmItem(pool,gm.id,grantOperation),grantGmItem(pool,gm.id,grantOperation)]);
  assert.equal(grantResults.filter(x=>x.replayed===true).length,1);
  const directResult=grantResults[0];
  assert.deepEqual(grantResults[1].items,directResult.items);
  await assert.rejects(grantGmItem(pool,gm.id,{...grantOperation,quantity:4}),/operation_conflict/);
  await assert.rejects(grantGmItem(pool,gm.id,{...direct,operationId:mailOperation.operationId}),/operation_conflict/);
  assert.equal(directResult.items.length,1);assert.equal(directResult.items[0].quantity,'3');
  assert.equal((await characterInbox(pool,player.id,hero.id)).messages.length,1);
  assert.equal((await pool.query("SELECT count(*)::text AS n FROM admin_audit WHERE actor_id=$1 AND action='character.inventory.grant' AND target_id=$2",[gm.id,hero.id])).rows[0].n,'1');
  await assert.rejects(getGmHistory(pool,player.id,hero.id),/Forbidden/);
  await assert.rejects(setGmStat(pool,{actorId:player.id,characterId:hero.id,stat:'strength',value:99}),/Forbidden/);
  const statEdit={actorId:gm.id,characterId:hero.id,stat:'strength',value:99,operationId:randomUUID()};
  const statResults=await Promise.all([setGmStat(pool,statEdit),setGmStat(pool,statEdit)]);
  assert.equal(statResults.filter(x=>x.replayed).length,1);
  await assert.rejects(setGmStat(pool,{...statEdit,value:100}),/operation_conflict/);
  assert.equal(Number((await getGmStats(pool,gm.id,hero.id)).stats.strength),99);
  const history=(await getGmHistory(pool,gm.id,hero.id)).history;
  assert.equal(history.length,3);
  assert.ok(history.every(x=>x.actor===gm.login));
  assert.ok(history.some(x=>x.action==='character.stat.set'&&x.details.value===99));
  const {rows:[equipment]}=await pool.query("SELECT d.definition_id,d.data FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE r.status='published' AND d.kind='item' AND d.data->>'stackable'='false' AND d.data->>'slot'='bron' AND jsonb_array_length(d.data->'qualityIds')>0 ORDER BY d.definition_id LIMIT 1");
  assert.ok(equipment);
  const upgraded={definitionId:equipment.definition_id,qualityId:equipment.data.qualityIds[0],quantity:1,upgradeLevel:3};
  await assert.rejects(sendGmMail(pool,gm.id,{...input,attachment:{...attachment,upgradeLevel:2}}),/mail_invalid_attachment/);
  const upgradedMail=await sendGmMail(pool,gm.id,{...input,attachment:upgraded});
  const claim=await claimMailAttachment(pool,player.id,hero.id,upgradedMail.message.id);
  const {items:[weapon]}=await grantGmItem(pool,gm.id,{recipientId:hero.id,...upgraded});
  const {rows:delivered}=await pool.query('SELECT upgrade_level FROM inventory_items WHERE id=ANY($1::uuid[])',[[claim.items[0].id,weapon.id]]);
  assert.deepEqual(delivered.map(item=>item.upgrade_level),[3,3]);
  await assert.rejects(getGmInventory(pool,player.id,hero.id),/forbidden/);
  const before=(await getGmInventory(pool,gm.id,hero.id)).items.find(i=>i.id===weapon.id);
  assert.equal(before.canEditUpgrade,true);
  const edit={characterId:hero.id,itemId:weapon.id,expectedQualityId:before.quality_id,expectedUpgradeLevel:before.upgrade_level,qualityId:equipment.data.qualityIds.at(-1),upgradeLevel:1};
  await assert.rejects(editGmInventory(pool,player.id,edit),/forbidden/);
  await assert.rejects(editGmInventory(pool,gm.id,{...edit,qualityId:'invalid'}),/invalid_item/);
  const editOp={...edit,operationId:randomUUID()};
  const edited=await Promise.all([editGmInventory(pool,gm.id,editOp),editGmInventory(pool,gm.id,editOp)]);
  assert.equal(edited.filter(x=>x.replayed).length,1);
  await assert.rejects(editGmInventory(pool,gm.id,{...editOp,upgradeLevel:editOp.upgradeLevel===10?9:10}),/operation_conflict/);
  await assert.rejects(editGmInventory(pool,gm.id,edit),/item_changed/);
  const after=(await getGmInventory(pool,gm.id,hero.id)).items.find(i=>i.id===weapon.id);
  assert.equal(after.bag_slot,before.bag_slot);
  assert.equal(after.definition_id,before.definition_id);
  assert.equal(after.quality_id,edit.qualityId);
  assert.equal(after.upgrade_level,1);
  const material=(await getGmInventory(pool,gm.id,hero.id)).items.find(i=>i.id===directResult.items[0].id);
  assert.equal(material.canEditUpgrade,false);
  await assert.rejects(editGmInventory(pool,gm.id,{characterId:hero.id,itemId:material.id,expectedQualityId:material.quality_id,expectedUpgradeLevel:material.upgrade_level,qualityId:material.quality_id,upgradeLevel:1}),/invalid_item/);
  const edits=(await getGmHistory(pool,gm.id,hero.id)).history.filter(x=>x.action==='character.inventory.edit');
  assert.equal(edits.length,1);assert.equal(edits[0].details.itemId,weapon.id);
  const plain=await sendGmMail(pool,gm.id,{recipientId:hero.id,subject:'Bez załącznika',body:''});
  await assert.rejects(claimMailAttachment(pool,player.id,hero.id,plain.message.id),/mail_no_attachment/);
  await pool.query("INSERT INTO character_mail(recipient_id,sender_label,subject,body,created_at) SELECT $1,'Test','Strona '||n,'Treść',now()+n*interval '1 second' FROM generate_series(1,105) n",[hero.id]);
  const page1=await characterInbox(pool,player.id,hero.id,1);
  const page2=await characterInbox(pool,player.id,hero.id,11);
  assert.equal(page1.total,'108');assert.equal(page1.unread,'106');
  assert.equal(page1.messages.length,10);assert.equal(page2.messages.length,8);
  assert.equal(page2.total,page1.total);assert.equal(page2.unread,page1.unread);
  assert.equal(new Set([...page1.messages,...page2.messages].map(m=>m.id)).size,18);
  assert.ok(page2.messages.some(m=>m.id===message.id&&m.claimed_at));
  assert.equal((await characterInbox(pool,player.id,hero.id,12)).messages.length,0);
  await assert.rejects(characterInbox(pool,player.id,hero.id,0),/invalid_request/);
  await assert.rejects(characterInbox(pool,gm.id,hero.id,2),/not_found/);
  // Zakładki, kasowanie, Support, ogłoszenia i wygasanie.
  const kinds={};for(const k of ['message','report','system'])kinds[k]=await characterInbox(pool,player.id,hero.id,1,k);
  assert.equal(kinds.system.total,'3');assert.equal(kinds.message.total,'105');assert.equal(kinds.report.total,'0');
  await assert.rejects(characterInbox(pool,player.id,hero.id,1,'support'),/forbidden/);
  await pool.query("UPDATE character_mail SET expires_at=now()-interval '1 second' WHERE id=$1",[page1.messages[0].id]);
  assert.equal((await characterInbox(pool,player.id,hero.id,1)).total,'107');
  const del=await deleteMail(pool,player.id,hero.id,(await characterInbox(pool,player.id,hero.id,1)).messages.map(m=>m.id));
  assert.equal(del.deleted,10);assert.equal((await characterInbox(pool,player.id,hero.id,1)).total,'97');
  await assert.rejects(deleteMail(pool,player.id,hero.id,[]),/invalid_request/);
  await assert.rejects(deleteMail(pool,gm.id,hero.id,[uuidSample]),/not_found/);
  const friend=await auth.register('mail_f_'+suffix,'test-password'),buddy=await chars.create(friend.id,{name:'Buddy '+suffix,raceId:'saiyan'});
  await sendPlayerMail(pool,player.id,hero.id,{recipientName:buddy.name.toUpperCase(),subject:'Cześć',body:'Treść'});
  assert.equal((await characterInbox(pool,friend.id,buddy.id,1,'message')).messages[0].sender_label,hero.name);
  await assert.rejects(sendPlayerMail(pool,player.id,hero.id,{recipientName:'Nie ma takiej '+suffix,subject:'x',body:'y'}),/not_found/);
  await sendPlayerMail(pool,player.id,hero.id,{support:true,subject:'Błąd',body:'Opis błędu'});
  assert.equal((await characterInbox(pool,gm.id,(await chars.create(gm.id,{name:'GM hero '+suffix,raceId:'saiyan'})).id,1,'support')).messages[0].subject,'Błąd');
  const broadcast=await broadcastGmMail(pool,gm.id,{subject:'Ogłoszenie',body:'Dla wszystkich',attachment,operationId:'11111111-1111-4111-8111-111111111111'});
  assert.ok(broadcast.recipientCount>=3);
  const replay=await broadcastGmMail(pool,gm.id,{subject:'Ogłoszenie',body:'Dla wszystkich',attachment,operationId:'11111111-1111-4111-8111-111111111111'});
  assert.equal(replay.replayed,true);
  assert.equal((await characterInbox(pool,friend.id,buddy.id,1,'system')).messages[0].subject,'Ogłoszenie');
  await assert.rejects(broadcastGmMail(pool,player.id,{subject:'x',body:'y'}),/forbidden/);
  const playerHandler=mailHandler({authenticate:async()=>({id:player.id,roles:['player']})},pool);
  const pageResponse=await playerHandler({method:'GET',headers:{authorization:'Bearer '+'a'.repeat(43)}},'/api/v1/characters/'+hero.id+'/mail/message/page/2');
  assert.equal(pageResponse.status,200);assert.equal(pageResponse.body.messages.length,10);
  const handler=mailHandler({authenticate:async()=>({id:player.id,roles:['player']})},pool);
  assert.equal((await handler({method:'POST',headers:{authorization:'Bearer '+'a'.repeat(43)}},'/api/v1/gm/mail')).status,403);
  await pool.query("DELETE FROM account_roles WHERE account_id=$1 AND role='gm'",[gm.id]);
  await assert.rejects(sendGmMail(pool,gm.id,input),/forbidden/);
  await assert.rejects(gmMailCatalog(pool,gm.id,{kind:'items',query:'test'}),/forbidden/);
  await assert.rejects(grantGmItem(pool,gm.id,direct),/forbidden/);
  await assert.rejects(grantGmItem(pool,gm.id,grantOperation),/forbidden/);
  await assert.rejects(sendGmMail(pool,gm.id,mailOperation),/forbidden/);
  await assert.rejects(getGmInventory(pool,gm.id,hero.id),/forbidden/);
  await assert.rejects(editGmInventory(pool,gm.id,edit),/forbidden/);
 }finally{await pool.end();}
});

test('player mail is limited per account and the public guild card exposes no internals',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const auth=new AuthService(pool),chars=new CharacterService(pool),suffix=Date.now().toString(36);
  const a=await auth.register('pm_a_'+suffix,'test-password'),b=await auth.register('pm_b_'+suffix,'test-password');
  const from=await chars.create(a.id,{name:'PmA '+suffix,raceId:'saiyan'}),to=await chars.create(b.id,{name:'PmB '+suffix,raceId:'saiyan'});
  const input={recipientId:to.id,subject:'Cześć',body:'linia 1\nlinia 2'};
  await assert.rejects(sendPlayerMail(pool,b.id,from.id,input),/not_found/);
  await assert.rejects(sendPlayerMail(pool,a.id,from.id,{...input,recipientId:from.id}),/invalid_request/);
  await assert.rejects(sendPlayerMail(pool,a.id,from.id,{...input,body:'a\u0000b'}),/invalid_request/);
  // Wysyłka grupowa gildii to jeden insert, więc liczy się jako jedna wiadomość.
  await pool.query("INSERT INTO character_mail(recipient_id,sender_id,sender_label,subject,body) SELECT $1,$2,'g','g','g' FROM generate_series(1,6)",[from.id,from.id]);
  const results=await Promise.allSettled(Array.from({length:7},()=>sendPlayerMail(pool,a.id,from.id,input)));
  assert.equal(results.filter(r=>r.status==='fulfilled').length,4);
  assert.equal((await characterInbox(pool,b.id,to.id)).messages.length,4);
  const {profile}=await publicCharacterProfile(pool,to.id);
  assert.equal(profile.name,to.name);assert.equal(profile.account_id,undefined);
  const {rows:[guild]}=await pool.query("INSERT INTO guilds(name,tag,leader_id,notes,message) VALUES($1,'PM',$2,'sekret','sekret') RETURNING id",['Gildia '+suffix,from.id]);
  assert.deepEqual(Object.keys((await publicGuild(pool,guild.id)).guild).sort(),['art','buildings','description','guild_level','id','leader_id','logo','members','name','planet_level','rank','tag','wars_draws','wars_lost','wars_won']);
  await pool.query('DELETE FROM guilds WHERE id=$1',[guild.id]);
 }finally{await pool.end();}
});

test('a send that waited for the account lock is stamped when it is saved, so the limit counts it separately',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const auth=new AuthService(pool),chars=new CharacterService(pool),suffix=Date.now().toString(36);
  const a=await auth.register('pl_a_'+suffix,'test-password'),b=await auth.register('pl_b_'+suffix,'test-password');
  const from=await chars.create(a.id,{name:'PlA '+suffix,raceId:'saiyan'}),to=await chars.create(b.id,{name:'PlB '+suffix,raceId:'saiyan'});
  const holder=await pool.connect();
  let sending,released;
  try{
   await holder.query('BEGIN');
   await holder.query('SELECT 1 FROM accounts WHERE id=$1 FOR UPDATE',[a.id]);
   sending=sendPlayerMail(pool,a.id,from.id,{recipientId:to.id,subject:'s',body:'b'});
   for(let i=0;i<200&&!(await pool.query("SELECT 1 FROM pg_stat_activity WHERE datname=current_database() AND wait_event_type='Lock'")).rowCount;i++)await new Promise(r=>setTimeout(r,10));
   released=(await holder.query('SELECT clock_timestamp()::text AS at')).rows[0].at;
  }finally{await holder.query('COMMIT');holder.release();}
  await sending;
  assert.equal((await pool.query('SELECT created_at>$2::timestamptz AS after FROM character_mail WHERE recipient_id=$1',[to.id,released])).rows[0].after,true);
 }finally{await pool.end();}
});

test('friendship needs consent, stays one row per pair and checks ownership',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const auth=new AuthService(pool),chars=new CharacterService(pool),suffix=Date.now().toString(36);
  const a=await auth.register('fr_a_'+suffix,'test-password'),b=await auth.register('fr_b_'+suffix,'test-password');
  const one=await chars.create(a.id,{name:'FrA '+suffix,raceId:'saiyan'}),two=await chars.create(b.id,{name:'FrB '+suffix,raceId:'saiyan'});
  await assert.rejects(changeFriend(pool,b.id,one.id,{action:'invite',targetId:two.id}),/not_found/);
  await assert.rejects(changeFriend(pool,a.id,one.id,{action:'invite',targetId:one.id}),/invalid_request/);
  await assert.rejects(changeFriend(pool,a.id,one.id,{action:'accept',targetId:two.id}),/invite_missing/);
  assert.equal((await changeFriend(pool,a.id,one.id,{action:'invite',targetId:two.id})).status,'invited');
  await assert.rejects(changeFriend(pool,a.id,one.id,{action:'accept',targetId:two.id}),/invite_missing/);
  await assert.rejects(changeFriend(pool,a.id,one.id,{action:'invite',targetId:two.id}),/invite_exists/);
  assert.deepEqual((await publicCharacterProfile(pool,two.id)).profile.friends,[]);
  assert.equal((await characterFriends(pool,b.id,two.id)).incoming[0].id,one.id);
  const invite=(await characterInbox(pool,b.id,two.id,1,'report')).messages.find(m=>m.action?.type==='friend_invite');
  assert.equal(invite.action.fromId,one.id.toLowerCase());
  await assert.rejects(characterFriends(pool,a.id,two.id),/not_found/);
  assert.equal((await changeFriend(pool,b.id,two.id,{action:'accept',targetId:one.id})).status,'accepted');
  assert.equal((await publicCharacterProfile(pool,two.id)).profile.friends[0].id,one.id);
  assert.equal((await characterInbox(pool,b.id,two.id,1,'report')).messages.some(m=>m.action?.type==='friend_invite'),false,'przyjęte zaproszenie znika z Raportów');
  await changeFriend(pool,a.id,one.id,{action:'cancel',targetId:two.id});
  assert.equal((await characterFriends(pool,b.id,two.id)).friends.length,1,'spóźnione cofnięcie nie zrywa przyjaźni');
  await changeFriend(pool,a.id,one.id,{action:'remove',targetId:two.id});
  assert.deepEqual((await characterFriends(pool,b.id,two.id)).friends,[]);
  // Limit 5: szósty znajomy nie wchodzi, a usunięta postać zwalnia miejsce.
  const extra=[];
  for(let i=0;i<6;i++)extra.push((await chars.create((await auth.register('fr_'+i+suffix,'test-password')).id,{name:'Fr'+i+' '+suffix,raceId:'saiyan'})).id);
  for(const other of extra.slice(0,5))await pool.query('INSERT INTO character_friends(requester_id,addressee_id,accepted_at) VALUES($1,$2,now())',[one.id,other]);
  await assert.rejects(changeFriend(pool,a.id,one.id,{action:'invite',targetId:extra[5]}),/friends_full/);
  await pool.query('UPDATE characters SET deleted_at=now(),deleted_account_id=account_id,account_id=NULL WHERE id=$1',[extra[0]]);
  assert.equal((await changeFriend(pool,a.id,one.id,{action:'invite',targetId:extra[5]})).status,'invited');
 }finally{await pool.end();}
});

test('a title item unlocks for good, only one is active and it adds its bonuses',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 const c=await pool.connect();
 try{
  const auth=new AuthService(pool),chars=new CharacterService(pool),suffix=Date.now().toString(36);
  const account=await auth.register('tt_'+suffix,'test-password');
  const hero=await chars.create(account.id,{name:'Tt '+suffix,raceId:'saiyan'});
  const {rows:[revision]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
  await c.query('BEGIN');
  // Opublikowanej rewizji nie wolno edytować; w cofanej transakcji testowej wyłączamy tę blokadę.
  await c.query('SET LOCAL session_replication_role=replica');
  await c.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'item','tytul-test',$2)",[revision.id,JSON.stringify({name:'Testowy Wojownik',slot:'tytul',stackable:false,qualityIds:['common'],base:{strength:7}})]);
  const {rows:[item]}=await c.query("INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,bag_slot) VALUES($1,'tytul-test','common',1,0) RETURNING id",[hero.id]);
  const strength=async()=>(await loadPlayerSnapshot(c,hero.id,revision.id)).attributes.strength;
  const before=await strength();
  const opened=await openUsableItem(c,{characterId:hero.id,itemId:item.id,operationId:randomUUID()});
  assert.equal(opened.title,'Testowy Wojownik');
  assert.equal(await strength(),before,'sam odblokowany tytuł nic nie daje');
  await c.query('UPDATE character_titles SET active=true WHERE character_id=$1',[hero.id]);
  assert.equal(await strength(),before+7);
  assert.deepEqual(await activeTitle(c,hero.id),{name:'Testowy Wojownik',color:null});
  await c.query('ROLLBACK');
  await assert.rejects(chooseTitle(pool,account.id,hero.id,'tytul-test'),/title_missing/);
  assert.deepEqual((await chooseTitle(pool,account.id,hero.id,null)).titles,[]);
 }finally{c.release();await pool.end();}
});

test('renaming costs 100 Zeni more each time and never charges a stale price',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const auth=new AuthService(pool),chars=new CharacterService(pool),suffix=Date.now().toString(36);
  const account=await auth.register('rn_'+suffix,'test-password');
  const hero=await chars.create(account.id,{name:'Rn '+suffix,raceId:'saiyan'});
  await assert.rejects(renameCharacter(pool,account.id,hero.id,{name:'Nowy '+suffix,expectedCost:100}),/Insufficient funds/);
  await pool.query("INSERT INTO wallets(character_id,currency_id,balance) VALUES($1,'zeni',350) ON CONFLICT(character_id,currency_id) DO UPDATE SET balance=350",[hero.id]);
  assert.equal((await renameCharacter(pool,account.id,hero.id,{name:'Nowy '+suffix,expectedCost:100})).cost,100);
  await assert.rejects(renameCharacter(pool,account.id,hero.id,{name:'Inny '+suffix,expectedCost:100}),/price_changed/);
  assert.equal((await renameCharacter(pool,account.id,hero.id,{name:'Inny '+suffix,expectedCost:200})).cost,200);
  assert.deepEqual(await renameInfo(pool,account.id,hero.id),{cost:300,zeni:'50'});
  const {rows:history}=await pool.query("SELECT details->>'from' AS old FROM admin_audit WHERE action='player_rename' AND target_id=$1 ORDER BY created_at",[hero.id]);
  assert.deepEqual(history.map(r=>r.old),['Rn '+suffix,'Nowy '+suffix]);
  await assert.rejects(renameCharacter(pool,account.id,hero.id,{name:'ab',expectedCost:300}),/invalid_name/);
 }finally{await pool.end();}
});
test('mail thread shows both sides of a conversation and nothing from other players',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const auth=new AuthService(pool),chars=new CharacterService(pool),suffix=Date.now().toString(36);
  const a=await auth.register('mt_a_'+suffix,'test-password'),b=await auth.register('mt_b_'+suffix,'test-password'),c=await auth.register('mt_c_'+suffix,'test-password');
  const ha=await chars.create(a.id,{name:'MtA '+suffix,raceId:'saiyan'}),hb=await chars.create(b.id,{name:'MtB '+suffix,raceId:'saiyan'}),hc=await chars.create(c.id,{name:'MtC '+suffix,raceId:'saiyan'});
  await sendPlayerMail(pool,a.id,ha.id,{recipientId:hb.id,subject:'Pytanie',body:'Pierwsza'});
  const first=(await characterInbox(pool,b.id,hb.id)).messages[0];
  assert.equal(first.sender_id,ha.id);
  // Odpowiedź z prefiksem „Re:” trafia do tego samego wątku.
  await sendPlayerMail(pool,b.id,hb.id,{recipientId:ha.id,subject:'Re: Pytanie',body:'Odpowiedź'});
  await sendPlayerMail(pool,c.id,hc.id,{recipientId:hb.id,subject:'Pytanie',body:'Obca wiadomość'});
  const thread=(await mailThread(pool,b.id,hb.id,first.id)).messages;
  assert.deepEqual(thread.map(m=>m.body).sort(),['Odpowiedź','Pierwsza']);
  assert.equal(thread.find(m=>m.body==='Odpowiedź').own,true);
  await assert.rejects(mailThread(pool,c.id,hc.id,first.id),/not_found/);
 }finally{await pool.end();}
});

test('HUD mail counts match the inbox, friend and guild invite lists',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const auth=new AuthService(pool),chars=new CharacterService(pool),suffix=Date.now().toString(36);
  const player=async name=>{
   const account=await auth.register('mc_'+name+'_'+suffix,'test-password');
   return {account,hero:await chars.create(account.id,{name:'Mc '+name+' '+suffix,raceId:'saiyan'})};
  };
  const me=await player('me'),waiting=await player('wait'),gone=await player('gone'),friend=await player('friend'),invited=await player('inv');
  const id=me.hero.id;
  const mail=(read,expires)=>pool.query("INSERT INTO character_mail(recipient_id,sender_label,subject,body,read_at,expires_at) VALUES($1,'x','x','x',$2,now()+$3::interval)",[id,read,expires]);
  await mail(null,'1 day');await mail(null,'1 day');await mail(new Date(),'1 day');await mail(null,'-1 day');
  const friendship=(from,to,accepted)=>pool.query('INSERT INTO character_friends(requester_id,addressee_id,accepted_at) VALUES($1,$2,$3)',[from.hero.id,to.hero.id,accepted]);
  await friendship(waiting,me,null);await friendship(gone,me,null);await friendship(friend,me,new Date());await friendship(me,invited,null);
  await pool.query('UPDATE characters SET deleted_account_id=account_id,account_id=NULL,deleted_at=now() WHERE id=$1',[gone.hero.id]);
  const {rows:[guild]}=await pool.query('INSERT INTO guilds(name) VALUES($1) RETURNING id',['Mc '+suffix]);
  await pool.query('INSERT INTO guild_invites(guild_id,character_id,invited_by) VALUES($1,$2,$3)',[guild.id,id,waiting.hero.id]);

  const counts=await mailCounts(pool,me.account.id,id);
  assert.deepEqual(counts,{mail:2,friends:1,guild:1});
  assert.equal(counts.mail,Number((await characterInbox(pool,me.account.id,id)).unread));
  assert.equal(counts.friends,(await characterFriends(pool,me.account.id,id)).incoming.length);
  assert.equal(counts.guild,(await guildInvites(pool,me.account.id,id)).invites.length);

  const handler=mailHandler({authenticate:async()=>({id:me.account.id})},pool);
  const get=(path,method='GET',token='a'.repeat(43))=>handler({method,headers:{authorization:'Bearer '+token}},path);
  assert.deepEqual((await get('/api/v1/characters/'+id+'/mail/counts')).body,counts);
  assert.equal((await get('/api/v1/characters/'+waiting.hero.id+'/mail/counts')).status,404);
  assert.equal((await get('/api/v1/characters/'+id+'/mail/counts','POST')).status,405);
  assert.equal((await get('/api/v1/characters/'+id+'/mail/counts','GET','zle')).status,401);
  await pool.query('DELETE FROM guilds WHERE id=$1',[guild.id]);
 }finally{await pool.end();}
});
