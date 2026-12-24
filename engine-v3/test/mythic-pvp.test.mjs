import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {equipItem} from '../src/inventory/equipment.mjs';
import {previewItem} from '../src/content/item-preview.mjs';
import {itemTooltipView} from '../src/inventory/item-view.mjs';
import {baseBonusLines} from '../src/client/bonus-labels.mjs';
import {loadPlayerSnapshot} from '../src/battle/player-snapshot.mjs';
import {buildDuelParticipant} from '../src/battle/duel-participants.mjs';
import {quoteQuality} from '../dist/domain/quality-upgrade.js';
import {quoteUpgrade} from '../dist/domain/upgrade.js';
import {simulateDuel} from '../dist/domain/duel.js';
import {resolveTurn} from '../dist/domain/turn.js';
import {statDefs} from '../public/wish.mjs';
const sql=readFileSync(new URL('../migrations/186_mythic_pvp.sql',import.meta.url),'utf8');
const jewelry=readFileSync(new URL('../migrations/192_mythic_jewelry.sql',import.meta.url),'utf8');
const defs=new Map([...(sql+jewelry).matchAll(/\('(pvp-myth-[a-z-]+)','({.*})'::jsonb\)/g)].map(([,id,json])=>[id,JSON.parse(json)]));
const scaling={qualityMultipliers:[1,1.1,1.25,1.5,2],flatGrowth:1.5,percentTarget:5,percentTargetLevel:9,maxUpgrade:10};
const rules={item_scaling:scaling,attributes:{attackPerStrength:1,defensePerEndurance:1,spiritAttackFactor:1},vitals:{baseHp:5000,baseKi:100,hpPerEndurance:10,kiPerKi:1}};
const special=['doubleWinPct','enemyCurrentHpPct','enemyDefensePct','drainBonusHpPct','drainBonusKiPct','criticalDefensePct','criticalAttackPct','agilityPct','healthBlessingPct','freezePct','shadowPct','enemyStatsReductionPct','doubleStrongestPct','doubleAllPct','doubleAttackPct','angelDodgePct','destructionPct','kiPiercePct'];
const r={normalCritPct:120,techniqueCritPct:200,techniqueArmorPct:20,minimumDamagePct:10,armorDivisor:2};
const t={kiAttackFactor:1,intelligenceReductionFactor:1,maxIntelligenceReduction:.5,cooldownRounds:13};
const stats={strength:200,endurance:100,intelligence:100,ki:100,speed:100};
const snapshot=async(ids=[],mode='pvp',values=stats)=>loadPlayerSnapshot({async query(s,params){
 const worn=ids.map(short=>'pvp-myth-'+short);
 if(s.includes('FROM characters c WHERE'))return {rows:[{race_id:'saiyan',level:500,stats:values,worn:['main','pvp'].flatMap(set=>worn.map((definition_id,i)=>({equipment_slot:set+':'+i,definition_id,quality_id:'common',upgrade_level:0,attributes:{}})))}]};
 if(s.includes('FROM content_revisions'))return {rows:[]};
 const [,kind,wanted]=params,data=kind==='item'?Object.fromEntries(worn.map(id=>[id,defs.get(id)])):rules;
 return {rows:wanted.filter(id=>data[id]).map(id=>({definition_id:id,data:data[id]}))};
}},'hero','rev',{mode});
test('61 przedmiotów, pięć ras, tylko PvP, progi poziomu i jakość bez aktywnej receptury',async()=>{
 assert.equal(defs.size,61);
 const images=new Set();
 for(const [id,data] of defs){
  images.add(data.image);
  assert.equal(readFileSync(new URL('../../'+data.image,import.meta.url))[0],137);
  for(const key of Object.keys(data.base))assert.ok(statDefs.some(([,keys])=>keys.includes(key)),key);
  assert.equal(data.defaultQualityId,'common');
  assert.equal(data.qualityIds.length,6);
  assert.equal(quoteQuality(data,4,0),null);
  assert.equal(quoteQuality(data,3,0).qualityId,'legendary');
  for(const race_id of ['saiyan','ziemianin','nameczanin','demon-mrozu','majin']){
   const equip=(set,level)=>equipItem({query:async s=>s.includes('FROM characters')?{rowCount:1,rows:[{race_id,level}]}:s.includes('JOIN content_definitions')?{rowCount:1,rows:[{quantity:1,definition_id:id,data}]}:{rowCount:0,rows:[]}},{characterId:'hero',revisionId:'rev',itemId:id,set,slot:data.slot});
   await equip('pvp',data.requiredLevel);
   await assert.rejects(equip('main',500),/category/);
   await assert.rejects(equip('pvp',data.requiredLevel-1),/level/);
  }
  const quote=quoteUpgrade(id,8,{catalog:defs,race:'saiyan',bonuses:{smithRank:1}});
  assert.equal(quote?.gold,45000,id);
  assert.equal(quote.materials.length,4);
  for(const [q,qualityId] of data.qualityIds.entries())for(const level of [0,9,25]){
   const {resolved}=previewItem([{kind:'combat_rules',id:'item_scaling',data:scaling}],{data,id,qualityId,level});
   const view=itemTooltipView(rules,{definition_id:id,quality_id:qualityId,upgrade_level:level},data);
   assert.deepEqual(view.stats,resolved);
   assert.equal(baseBonusLines(view.stats,String).length,Object.keys(data.base).length,id);
   for(const [k,v] of Object.entries(data.base))assert.equal(resolved[k],Math.round((v+level)*(special.includes(k)?1:scaling.qualityMultipliers[q]??2.5)*100)/100,id+' '+k);
  }
  assert.deepEqual(await snapshot([id.slice(9)],'pvm'),await snapshot([],'pvm'));
 }
 assert.equal(images.size,61);
});
test('Każdy z 61 przedmiotów wpływa na uczestników PvP, premie rasowe działają na pięć ras',async()=>{
 const base=await snapshot();
 for(const id of defs.keys()){
  const p=await snapshot([id.slice(9)]);
  const sides=(a,b)=>[buildDuelParticipant(a,b,[]),buildDuelParticipant(b,a,[])];
  assert.notDeepEqual(sides(p,base),sides(base,base),id);
 }
 const attack=await snapshot(['whis-pas']),defend=await snapshot(['goku-pas']);
 for(const race_id of ['saiyan','ziemianin','nameczanin','demon-mrozu','majin']){
  attack.character.race_id=defend.character.race_id=race_id;
  const p=buildDuelParticipant(attack,defend,[]).fighter;
  assert.equal(p.normal.outgoingRacePct,2);
  assert.equal(p.technique.incomingRacePct,2);
 }
 const reducer=await snapshot(['goku-zbroja']);
 const result=simulateDuel(r,t,{maxRounds:1},buildDuelParticipant(reducer,base,[]),buildDuelParticipant(base,reducer,[]),'pvp',()=>.9);
 // [46b] 5% redukcji z przedmiotu działa jak 5/105.
 assert.ok(Math.abs(result.enemy.speed-100*100/105)<1e-9);
 assert.ok(Math.abs(result.enemy.attack-200*100/105)<1e-9);
});
test('Podwojenia na starcie liczą atrybuty, HP i KI bez zmiany zapisu',async()=>{
 const enemy=await snapshot(),other=buildDuelParticipant(enemy,enemy,[]);
 for(const name of ['gogeta','beerus']){
  const p=await snapshot([name+'-buty']);
  const side=buildDuelParticipant(p,enemy,[]);
  const fight=(mode,roll)=>simulateDuel(r,t,{maxRounds:1},side,other,mode,()=>roll);
  const a=fight('pvp',0),b=fight('pvp',.9);
  assert.ok(a.player.attack>b.player.attack);
  assert.equal(a.start.player.hp>b.start.player.hp,name==='gogeta');
  assert.equal(a.start.player.ki>b.start.player.ki,name==='gogeta');
  assert.equal(fight('pvm',0).player.attack,b.player.attack);
  assert.equal(side.fighter.attack,b.player.attack);
 }
});
test('Atak dodatkowy, zniszczenie, przebicie, anielski unik i brak aktywacji w PvM',async()=>{
 const p=await snapshot(['beerus-pas','beerus-opaska','beerus-buty']);
 const other=await snapshot([], 'pvp',{...stats,intelligence:200});
 const actor=buildDuelParticipant(p,other,[]).fighter,target=buildDuelParticipant(other,p,[]).fighter;
 const move={kind:'technique',id:'dzialo_ki',shots:7,baseDamage:100,cost:10};
 const turn=(a,d,m=move,round=1,mode='pvp',random=()=>0)=>resolveTurn(r,t,a,d,m,round,mode,random);
 const x=turn(actor,target),y=turn(actor,target,move,1,'pvm');
 assert.equal(x.events.filter(e=>e.kind==='technique').length,7);
 assert.equal(x.events.filter(e=>e.kind==='hit').length,1);
 assert.equal(x.actor.ki,actor.ki-10);
 assert.equal(x.events.filter(e=>e.kind==='destruction').length,1);
 assert.equal(y.events.filter(e=>e.kind==='hit'||e.kind==='destruction').length,0);
 const dmg=a=>turn(a,target,{kind:'normal'},2,'pvp',()=>.9).events[0].damage;
 assert.equal(dmg({...actor,destroyed:true}),dmg(actor)*.9);
 const plain=turn({...actor,kiPiercePct:0},target);
 assert.ok(Math.abs(x.events[0].damage/plain.events[0].damage-1.02)<1e-8);
 const w=buildDuelParticipant(await snapshot(['whis-opaska']),p,[]).fighter;
 let rolls=0;
 turn({...actor,doubleAttackPct:0,destructionPct:0,technique:{...actor.technique,criticalChancePct:0}},w,move,1,'pvp',()=>{rolls++;return .9;});
 assert.equal(rolls,1);
 const protectedSide=turn(actor,w).target;
 assert.equal(protectedSide.hp,w.hp);
 assert.equal(turn(actor,protectedSide,move,2,'pvp',()=>.9).target.hp,w.hp);
 assert.ok(turn(actor,protectedSide,move,3,'pvp',()=>.9).target.hp<w.hp);
 assert.equal(turn({...protectedSide,bleedTurns:1,bleedDamage:100},actor).actor.hp,w.hp);
 assert.ok(turn(actor,w,move,1,'pvm').target.hp<w.hp);
});

test('Biżuteria: otwarcie walki, redukcje, zmrożenie i piąty atak',async()=>{
 const p=await snapshot(['kaio-pierscien','mroz-kolczyki','kule-kolczyki']);
 const e=await snapshot(['zniszczenia-naszyjnik','zniszczenia-pierscien']);
 const hero=buildDuelParticipant(p,e,[]),foe=buildDuelParticipant(e,p,[]);
 const fight=side=>simulateDuel(r,t,{maxRounds:5},side,foe,'pvp',()=>0);
 const frozen=fight(hero);
 assert.equal(frozen.start.player.hp,2*p.maxHp);
 assert.equal(frozen.start.player.ki,p.maxKi);
 assert.equal(frozen.player.armor,p.armor);
 assert.equal(frozen.log.filter(x=>x.side==='enemy')[4].events[0].kind,'dodge');
 const normal=fight({...hero,fighter:{...hero.fighter,freezePct:0}});
 assert.ok(Math.abs(normal.start.player.hp-(2*p.maxHp+p.baseHp)/2*100/102)<1e-6);
 assert.equal(normal.start.player.ki,(p.maxKi+p.baseKi)/2);
 assert.ok(Math.abs(normal.player.armor-p.armor*100/102*100/105)<1e-6);
});
test('Krytyczna obrona raz, przebicie redukcji pozostawia obronę',async()=>{
 const p=await snapshot(['kaio-naszyjnik']),e=await snapshot(['boga-pierscien']);
 const a=buildDuelParticipant(p,e,[]).fighter,d=buildDuelParticipant(e,p,[]).fighter;
 const hit=(x,y)=>resolveTurn(r,t,{...x,speed:y.speed},y,{kind:'normal'},1,'pvp',()=>0);
 const damage=(x,y)=>hit(x,y).events[0].damage;
 assert.ok(damage(a,d)>damage({...a,criticalAttackPct:0},d));
 assert.ok(damage(a,d)<damage(a,{...d,armor:0}));
 const first=hit(a,{...d,criticalDefensePct:100});
 assert.equal(first.events[0].damage,damage({...a,attack:a.attack*.75},d));
 assert.equal(damage(a,first.target),damage(a,d));
});

test('Podwójna chwała i ochrona cienia po obu stronach areny',async()=>{
 const {settleArenaFame,arenaFameChange}=await import('../src/battle/arena-fame.mjs');
 for(const outcome of ['win','loss']){
  const db={query:async sql=>({rowCount:2,rows:sql.includes('FROM battle_records')?[{outcome,doubled:'true',shadow:'true'}]:sql.includes('count(*)')?[{n:0}]:[]})};
  const change=await settleArenaFame(db,{characterId:'a',enemyCharacterId:'b',battleId:'11111111-1111-1111-1111-111111111111',outcome});
  const base=arenaFameChange(500n,500n,outcome);
  for(const key of ['player','opponent'])assert.equal(change[key],base[key]>0n?String(base[key]*2n):'0');
 }
});
