import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {characterTitles} from '../src/character/titles.mjs';
test('the admin role gives the black Twórca title to old and new characters and taking the role removes it',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const auth=new AuthService(pool),chars=new CharacterService(pool),suffix=Date.now().toString(36);
  const account=await auth.register('ct_'+suffix,'test-password'),other=await auth.register('ct_o_'+suffix,'test-password');
  const before=await chars.create(account.id,{name:'Ct '+suffix,raceId:'saiyan'}),plain=await chars.create(other.id,{name:'Ct o '+suffix,raceId:'saiyan'});
  assert.deepEqual((await characterTitles(pool,account.id,before.id)).titles,[]);
  await pool.query("INSERT INTO account_roles(account_id,role) VALUES($1,'admin')",[account.id]);
  const [old]=(await characterTitles(pool,account.id,before.id)).titles;
  assert.equal(old.name,'Twórca');assert.equal(old.color,'#000000');assert.equal(old.active,true);
  const later=await chars.create(account.id,{name:'Ct 2 '+suffix,raceId:'saiyan'});
  assert.equal((await characterTitles(pool,account.id,later.id)).titles[0].name,'Twórca');
  assert.deepEqual((await characterTitles(pool,other.id,plain.id)).titles,[]);
  await pool.query("DELETE FROM account_roles WHERE account_id=$1 AND role='admin'",[account.id]);
  assert.deepEqual((await characterTitles(pool,account.id,before.id)).titles,[]);
 }finally{await pool.end();}
});
