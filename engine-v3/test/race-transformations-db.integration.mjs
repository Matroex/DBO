import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {loadOwnedTechniques,unlockQuestTechnique,validateTechniqueDefinition,techniqueAtLevel} from '../src/character/technique-catalog.mjs';
import {toForm,toData} from '../src/client/technique-form.mjs';
import {resolveTurn} from '../dist/domain/turn.js';

// Tabela z taska [42], przepisana niezależnie od migracji: [mnożnik PvM, tury PvP, cooldown, bonus do obrażeń, efekty, grupa wymagań].
const each=v=>[v,v,v,v,v];
const x=(...v)=>v;
const none=each(0);
const table={
 saiyan:{
  ssj:[x(5,6,6,7,8),x(5,5,5,4,3),12,none,{'statStrongest.pct':x(10,20,40,60,80)},'s1'],
  ssj2:[x(10,10,11,12,12),x(5,5,5,4,3),12,none,{'statsSelected.strengthPct':x(10,15,20,25,30),'statsSelected.endurancePct':x(10,15,20,25,30),'statsSelected.speedPct':none,'statsSelected.intelligencePct':none,'statsSelected.kiPct':none},'s2'],
  ssj3:[x(15,15,16,16,17),each(21),21,x(100,110,120,140,200),{'kiUpkeep.pct':x(10,12,15,20,20),'vulnerable.pct':each(25),'statsAll.pct':each(50)},'s3'],
  ssj4:[x(20,20,21,22,22),each(3),21,none,{'basicSeries.chancePct':x(20,25,30,35,35),'basicSeries.shots':x(2,2,3,3,4),'basicSeries.perTenThousand':each(1),'basicSeries.limit':each(10)},'s4'],
  'ssj-god':[each(30),each(21),21,none,{},'god'],
  ssjb:[each(30),x(1,1,1,2,2),21,none,{'statsAll.pct':x(100,200,300,400,500)},'blue'],
 },
 ziemianin:{
  potential:[x(5,8,10,12,13),each(5),12,none,{'statTop3.pct':x(20,40,60,80,100)},'potential'],
  mystic:[x(15,19,23,27,30),each(21),21,none,{'damageBoost.attackPct':x(20,40,60,80,100),'damageBoost.techniquePct':x(20,40,60,80,100)},'mystic'],
 },
 'demon-mrozu':{
  frost1:[x(5,6,6,7,8),each(5),12,none,{'guard.pct':x(10,13,16,19,22)},'s1'],
  frost2:[x(10,10,11,12,12),each(5),12,none,{'damageBoost.attackPct':none,'damageBoost.techniquePct':x(15,20,25,30,35)},'s2'],
  frost3:[x(15,15,16,17,18),each(4),12,none,{'pierce.pct':x(15,20,25,30,35)},'s3'],
  frost4:[x(20,22,25,27,30),each(4),21,x(50,70,90,110,130),{'kiUpkeep.pct':each(8)},'s4'],
 },
 nameczanin:{
  'namek-giant':[x(5,6,6,7,8),each(5),12,none,{'maxHp.pct':x(20,30,40,50,60)},'s1'],
  'namek-pakt-rasy':[x(10,10,11,12,12),each(5),12,none,{'regenHp.pct':x(3,4,5,6,7)},'s2'],
  'namek-pakt-krwi':[x(15,15,16,17,18),each(4),12,none,{'lifesteal.pct':x(15,20,25,30,35)},'s3'],
  'namek-pakt-wyniesienia':[x(20,22,25,27,30),each(4),21,x(40,50,60,70,80),{'regenHp.pct':each(5),'regenKi.pct':each(5)},'s4'],
 },
 majin:{
  'buu-kai':[x(5,6,6,7,8),each(5),12,none,{'regenKi.pct':x(4,5,6,7,8)},'s1'],
  'buu-fuzja':[x(10,10,11,12,12),each(5),12,none,{'extraAttack.chancePct':x(15,20,25,30,35)},'s2'],
  'buu-mystic':[x(15,15,16,17,18),each(4),12,none,{'damageBoost.attackPct':none,'damageBoost.techniquePct':x(25,35,45,55,65)},'s3'],
  'buu-pierwotna':[x(20,22,25,27,30),each(4),21,each(50),{'revive.pct':x(10,15,20,25,30)},'s4'],
 },
};
// Wymagania na poziomy 2–5: [poziom postaci, statystyka KI, Boska KI, złoto, druga waluta, Boskie cząsteczki].
const low=x(1000,1500,2000,2500),high=x(10000,15000,20000,25000),millions=x(1e6,2e6,3e6,4e6),tens=x(1e7,2e7,3e7,4e7),late=x(500,600,700,800);
const tiers={
 s1:[x(200,200,200,200),x(5e4,1e5,2e5,3e5),null,x(1e5,2e5,3e5,5e5),low],
 s2:[x(300,300,300,300),x(2e5,2e5,2e5,2e5),null,millions,low],
 s3:[x(400,400,400,400),x(5e5,1e6,2e6,5e6),null,tens,high],
 s4:[late,x(1e6,2e6,5e6,1e7),null,tens,high],
 god:[late,x(0,0,0,0),x(1000,2000,4000,5000),tens,high,x(100,200,500,1000)],
 blue:[late,x(0,0,0,0),x(5000,1e4,15000,2e4),tens,high,x(100,200,500,1000)],
 potential:[x(200,240,280,300),x(2e5,2e5,2e5,2e5),null,millions,low],
 mystic:[late,x(1e6,2e6,5e6,1e7),null,tens,high],
};
const currency={saiyan:'komorki-ssj',ziemianin:'ukryty-potencjal','demon-mrozu':'mrozne',nameczanin:'natura',majin:'buu'};
const ids=Object.values(table).flatMap(Object.keys);

const url=process.env.DATABASE_URL;
const migration=new URL('../migrations/198_race_transformations.sql',import.meta.url);
async function published(c){
 const {rows}=await c.query("SELECT d.definition_id,d.data,d.revision_id FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id AND r.status='published' WHERE d.kind='technique'");
 return {revisionId:rows[0].revision_id,raw:Object.fromEntries(rows.map(r=>[r.definition_id,r.data]))};
}

test('[42c] 20 przemian z tabeli: wartości, wymagania, kreator, ruch w walce, własność tylko swojej rasy',async()=>{
 const pool=new pg.Pool({connectionString:url});
 try{
  const {revisionId,raw}=await published(pool);
  assert.equal(ids.length,20);
  for(const [race,list] of Object.entries(table))for(const [id,[mult,rounds,cd,damage,fx,tier]] of Object.entries(list)){
   const d=validateTechniqueDefinition(raw[id],id);
   assert.deepEqual([d.races,d.kind,d.formId,d.cost,d.baseDamage],[[race],'transformation',id,0,0],id);
   assert.ok(d.description.length>20,id+' opis');
   for(const [i,l] of d.levels.entries()){
    assert.deepEqual([l.statMultiplier,l.durationRounds,l.cooldownRounds,l.damagePct,l.durationMinutes,l.costKi,l.costHpPct,l.backlashMultiplier],[mult[i],rounds[i],cd,damage[i],60,0,0,1],id+' poziom '+(i+1));
    assert.equal(l.pvmEffects,undefined,id);
    const flat=Object.fromEntries(Object.entries(l.effects??{}).flatMap(([name,values])=>Object.entries(values).map(([k,v])=>[name+'.'+k,v])));
    assert.deepEqual(flat,Object.fromEntries(Object.entries(fx).map(([k,v])=>[k,v[i]])),id+' efekty '+(i+1));
    assert.equal(!!l.effects?.lockForms,id==='ssj-god',id);
   }
   const [level,ki,divine,gold,amount,god]=tiers[tier];
   assert.deepEqual(d.upgrades,[0,1,2,3].map(i=>({to:i+2,level:level[i],kiStat:ki[i],...(divine&&{divineKi:divine[i]}),gold:gold[i],particles:{zenkai:low[i],[currency[race]]:amount[i],...(god&&{boskie:god[i]})}})),id+' wymagania');
   assert.deepEqual(validateTechniqueDefinition(toData(toForm(raw[id])),id),d,id+' zapis w kreatorze');
   // Ruch z układu walki włącza formę za darmo na tyle tur, ile mówi tabela.
   const t=techniqueAtLevel({...d,level:5}),fighter={hp:100,ki:100,maxHp:100,maxKi:100,attack:10,armor:0,speed:1,intelligence:1,kiStat:1,stunTurns:0,guardTurns:0,bleedTurns:0,lastTechniqueRound:{}};
   const move={kind:'transformation',id,costKi:t.current.costKi,costHpPct:t.current.costHpPct,damagePct:t.current.damagePct,durationTurns:t.current.durationRounds,cooldownRounds:t.current.cooldownRounds,backlash:t.current.backlashMultiplier,effects:t.current.effects};
   const turn=resolveTurn({},{},fighter,fighter,move,1,'pvp',()=>.99);
   assert.deepEqual([turn.events[0]?.kind,turn.actor.buffTurns,turn.actor.ki],['transformation',rounds[4],100],id+' ruch');
  }
  const {rows:[account]}=await pool.query("INSERT INTO accounts(login,password_hash) VALUES($1,'test') RETURNING id",['tf_'+randomUUID()]);
  for(const [slot,[race,list]] of Object.entries(table).entries()){
   const {rows:[hero]}=await pool.query("INSERT INTO characters(account_id,name,race_id,slot,level,experience,creation_revision_id) VALUES($1,$2,$3,$4,10,0,$5) RETURNING id",[account.id,'Tf '+randomUUID().slice(0,8),race,slot,revisionId]);
   for(const id of ids)assert.equal((await unlockQuestTechnique(pool,{characterId:hero.id,revisionId,techniqueId:id,amount:1})).unlocked,id in list,race+' '+id);
   assert.deepEqual((await loadOwnedTechniques(pool,hero.id,revisionId,{transformations:true})).map(t=>t.formId).sort(),Object.keys(list).sort(),race);
  }
 }finally{await pool.end();}
});

test('[42c] ponowne wgranie nie nadpisuje treści z serwera ani Kaioken',async()=>{
 const pool=new pg.Pool({connectionString:url}),c=await pool.connect();
 try{
  await c.query('BEGIN');
  const before=await published(c),edited={...before.raw.ssj,name:'Zmienione na serwerze'};
  await c.query('SET LOCAL session_replication_role=replica');
  await c.query("UPDATE content_definitions SET data=$2::jsonb WHERE revision_id=$1 AND kind='technique' AND definition_id='ssj'",[before.revisionId,JSON.stringify(edited)]);
  await c.query('SET LOCAL session_replication_role=origin');
  await c.query(await readFile(migration,'utf8'));
  const after=await published(c);
  assert.notEqual(after.revisionId,before.revisionId);
  assert.deepEqual(after.raw,{...before.raw,ssj:edited});
 }finally{await c.query('ROLLBACK');c.release();await pool.end();}
});
