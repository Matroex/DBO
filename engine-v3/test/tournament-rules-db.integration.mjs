import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {legacyCompetitiveRules} from '../src/content/competitive-rules.mjs';
import {tournamentView} from '../src/battle/tournament-http.mjs';
import {tournamentCategories} from '../src/battle/tournament-rules.mjs';
test('each category shows the rules of its own revision, and each revision is read once per request',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const auth=new AuthService(pool),chars=new CharacterService(pool),suffix=randomUUID().slice(0,8);
  const account=await auth.register('tour_rules_'+suffix,'test-password');
  const hero=await chars.create(account.id,{name:'Rules '+suffix,raceId:'saiyan'});
  const {rows:[{id:published}]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  const revision=async number=>{
   const {rows:[{id}]}=await pool.query('INSERT INTO content_revisions(schema_version) VALUES(1) RETURNING id');
   const data=legacyCompetitiveRules();
   data.tournament.fee=number;data.tournament.goldReward=number*10;
   for(const category of Object.keys(data.tournament.categories))data.tournament.categories[category]={premium:number,chest:`chest-${number}-${category.replace('+','')}`};
   await pool.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'combat_rules','competitive_rules',$2::jsonb)",[id,JSON.stringify(data)]);
   return {id,data:data.tournament};
  };
  const first=await revision(111),second=await revision(222);
  const reads=[];
  const counting={connect:async()=>{
   const c=await pool.connect();
   return {query:(sql,args)=>{if(sql.includes("definition_id='competitive_rules'"))reads.push(args[0]);return c.query(sql,args);},release:()=>c.release()};
  }};
  const day='2099-05-05',clock=async()=>({day,phase:'open'});
  const view=async()=>{reads.length=0;return tournamentView(counting,account.id,hero.id,{clock});};
  const shown=(body,category)=>{
   const {revisionId,fee,goldReward,premium,chest}=body.categories.find(x=>x.category===category);
   return {revisionId,fee,goldReward,premium,chest};
  };
  const from=({id,data},category)=>({revisionId:id,fee:String(data.fee),goldReward:String(data.goldReward),...data.categories[category]});
  const open=(category,revisionId)=>pool.query('INSERT INTO tournaments(day,category,revision_id) VALUES($1,$2,$3)',[day,category,revisionId]);

  const empty=await view();
  assert.deepEqual(reads,[published]);
  const current=shown(empty,'500+');

  // Two categories share a revision, one has another, one is pinned to the published one.
  await open('1-20',first.id);await open('21-50',second.id);await open('51-100',first.id);await open('101-149',published);
  const mixed=await view();
  assert.deepEqual(shown(mixed,'1-20'),from(first,'1-20'));
  assert.deepEqual(shown(mixed,'21-50'),from(second,'21-50'));
  assert.deepEqual(shown(mixed,'51-100'),from(first,'51-100'));
  assert.deepEqual(shown(mixed,'101-149'),shown(empty,'101-149'));
  assert.deepEqual(shown(mixed,'500+'),current);
  assert.deepEqual(mixed.categories.map(x=>x.category),Object.keys(tournamentCategories));
  assert.deepEqual([mixed.fee,mixed.goldReward],[current.fee,current.goldReward]);
  assert.deepEqual([...reads].sort(),[published,first.id,second.id].sort());

  // Every category has a row on the published revision: still a single read.
  await pool.query('UPDATE tournaments SET revision_id=$2 WHERE day=$1',[day,published]);
  for(const category of Object.keys(tournamentCategories).slice(4))await open(category,published);
  await view();
  assert.deepEqual(reads,[published]);
 }finally{await pool.end();}
});
