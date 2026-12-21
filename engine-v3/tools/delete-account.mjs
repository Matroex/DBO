// Usuwa dane konta na prośbę gracza. Uruchamiane tylko na serwerze; nie da się tego cofnąć.
// Historia walk, targu i turniejów wskazuje na postacie, więc zostają bez właściciela i bez nazwy.
// shortcut: stare zapisy walk i dziennik moderacji mogą nadal zawierać dawną nazwę; czyścić je, jeśli gracz o to poprosi.
import {createInterface} from 'node:readline/promises';
import pg from 'pg';
import {detachCharacter} from '../src/character/service.mjs';
const [login,extra]=process.argv.slice(2);
if(!login||extra||!process.env.DATABASE_URL&&!process.env.PGHOST)throw Error('Usage: node tools/delete-account.mjs <existing-login> with database environment');
const gone='Usunięta postać';
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
try{
 const {rows:[account]}=await pool.query('SELECT id,login,email,created_at,ARRAY(SELECT role FROM account_roles WHERE account_id=a.id) AS roles FROM accounts a WHERE lower(login)=lower($1)',[login]);
 if(!account)throw Error('Account not found');
 const staff=roles=>roles.some(role=>role==='gm'||role==='admin');
 if(staff(account.roles))throw Error('To konto ma rolę gm albo admin. Najpierw ją odbierz.');
 const {rows:heroes}=await pool.query('SELECT name,level FROM characters WHERE account_id=$1 ORDER BY slot',[account.id]);
 console.log('Konto: '+account.login+'\nE-mail: '+(account.email??'brak')+'\nZałożone: '+account.created_at.toISOString().slice(0,10)+'\nPostacie: '+(heroes.map(h=>h.name+' ('+h.level+')').join(', ')||'brak'));
 const prompt=createInterface({input:process.stdin,output:process.stdout});
 const typed=await prompt.question('Wpisz login jeszcze raz, żeby usunąć na stałe: ');prompt.close();
 if(typed.trim()!==account.login)throw Error('Login się nie zgadza; niczego nie usunięto');
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  await c.query('SELECT 1 FROM accounts WHERE id=$1 FOR UPDATE',[account.id]);
  const {rows:roles}=await c.query('SELECT role FROM account_roles WHERE account_id=$1',[account.id]);
  if(staff(roles.map(r=>r.role)))throw Error('To konto dostało rolę gm albo admin; niczego nie usunięto');
  // Postać spakowana przez to konto mogła już trafić do kogoś innego, więc liczy się to, kto trzyma skrzynię.
  const {rows:characters}=await c.query('SELECT id,account_id FROM characters WHERE account_id=$1 OR deleted_account_id=$1 AND packed_box IS NULL ORDER BY id FOR UPDATE',[account.id]);
  for(let added=true;added;){
   const {rows}=await c.query(`SELECT id,account_id FROM characters WHERE NOT id=ANY($1::uuid[]) AND packed_box::text IN (
     SELECT attributes->>'characterBox' FROM inventory_items WHERE character_id=ANY($1::uuid[])
     UNION SELECT attributes->>'characterBox' FROM stored_items WHERE character_id=ANY($1::uuid[]) OR account_id=$2
     UNION SELECT attributes->>'characterBox' FROM market_offers WHERE seller_id=ANY($1::uuid[]) AND status='open') FOR UPDATE`,[characters.map(r=>r.id),account.id]);
   characters.push(...rows);added=rows.length>0;
  }
  const ids=characters.map(r=>r.id);
  for(const {id,account_id} of characters){
   if(!account_id)continue;
   // Gildia z innymi członkami dostaje nowego lidera: najpierw ten z największymi uprawnieniami.
   await c.query('UPDATE guilds g SET leader_id=next.character_id FROM (SELECT m.character_id,m.guild_id FROM guild_members m JOIN characters ch ON ch.id=m.character_id WHERE m.guild_id=(SELECT id FROM guilds WHERE leader_id=$1) AND ch.account_id IS DISTINCT FROM $2 ORDER BY cardinality(m.permissions) DESC,ch.level DESC,ch.id LIMIT 1) next WHERE g.id=next.guild_id',[id,account.id]);
   await detachCharacter(c,account.id,id);
  }
  await c.query('DELETE FROM chat_messages WHERE character_id=ANY($1)',[ids]);
  await c.query('DELETE FROM character_mail WHERE recipient_id=ANY($1)',[ids]);
  await c.query('UPDATE character_mail SET sender_label=$2 WHERE sender_id=ANY($1)',[ids,gone]);
  await c.query('DELETE FROM guild_invites WHERE character_id=ANY($1)',[ids]);
  await c.query('UPDATE tournament_entrants SET name=$2 WHERE character_id=ANY($1)',[ids,gone]);
  await c.query("UPDATE characters SET name=$2,child_code='',packed_box=NULL WHERE id=ANY($1)",[ids,gone]);
  for(const table of ['sessions','account_tokens','account_roles','character_world_presence','idempotency_keys'])await c.query('DELETE FROM '+table+' WHERE account_id=$1',[account.id]);
  // Myślnik w loginie sprawia, że nikt nie zarejestruje takiej nazwy; takiego hasła nie da się dopasować.
  await c.query("UPDATE accounts SET login='usuniete-'||left(replace(id::text,'-',''),20),password_hash='deleted',email=NULL,totp_secret=NULL,totp_last_step=NULL,ban_reason=NULL,muted_until=NULL,terms_version=NULL,terms_accepted_at=NULL WHERE id=$1",[account.id]);
  await c.query("INSERT INTO admin_audit(actor_id,action,target_id,details) VALUES($1,'local_account_deleted',($1::uuid)::text,jsonb_build_object('source','operator-cli','characters',$2::int))",[account.id,ids.length]);
  await c.query('COMMIT');
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 console.log('Usunięte. Kopie zapasowe z tymi danymi wygasną same albo usuń je ręcznie.');
}finally{await pool.end();}
