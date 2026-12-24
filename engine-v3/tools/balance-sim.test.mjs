import test from 'node:test';
import assert from 'node:assert/strict';
import {canPlaceCombatMove} from '../src/client/combat-placement.mjs';
import {judge} from './balance-bonuses.mjs';
import {loadFighter,duelPair,duel,worldFight,builds,races,buildEquipment,characterState,skillRanks,memoryClient} from './balance-sim.mjs';

test('symulator woła prawdziwe walki, a to samo ziarno daje ten sam wynik',async()=>{
 const a=await loadFighter('wszystko','saiyan',500),b=await loadFighter('atak','majin',500);
 const fight=()=>duel(duelPair(a,b),7);
 assert.deepEqual(fight(),fight());
 // [46b] Suma redukcji statystyk grubo ponad 100% nie zabiera przeciwnikowi całego ataku.
 assert.ok(a.snapshot.reductions.raw.enemyStrengthReductionPct>=100);
 assert.ok(duelPair(a,b).enemy.fighter.attack>0);
 assert.ok(fight().rounds>=5);
 assert.deepEqual(await worldFight(b,'forestedge:boss',3),await worldFight(b,'forestedge:boss',3));
});

// [46b] Cel z [46] na najmocniejszych postaciach: nikt nie ginie przed 5. rundą ani jednym ciosem, a lustro nie kończy się remisem.
test('[46b] walka kończy się po co najmniej 5 rundach, bez remisu i jednego ciosu',async()=>{
 for(const [build,race] of [['wytrzymalosc','saiyan'],['wszystko','nameczanin'],['atak','majin']]){
  const f=await loadFighter(build,race,500);
  for(let seed=0;seed<5;seed++){
   const r=duel(duelPair(f,f),seed);
   assert.notEqual(r.outcome,'draw');assert.ok(r.rounds>=5&&r.rounds<=16,build+' '+r.rounds);assert.equal(r.oneShot,null);
  }
 }
});

test('PvM: przedmioty PvM są założone i zmieniają atak, HP i obronę',async()=>{
 const full=await loadFighter('atak','saiyan',500);
 const {loadPlayerSnapshot}=await import('../src/battle/player-snapshot.mjs');
 const state=characterState('atak','saiyan',500,{pvm:true});
 assert.ok(state.worn.filter(i=>i.equipment_slot.startsWith('main:')).length>5);
 const snap=worn=>loadPlayerSnapshot(memoryClient({...state,worn}),state.id,'balance{}',{mode:'pvm'});
 const geared=await snap(state.worn),bare=await snap(state.worn.filter(i=>i.equipment_slot==='main:energia'));
 assert.ok(geared.attack.min>bare.attack.min*1.2);
 assert.ok(geared.equipment.length>bare.equipment.length);
 assert.ok(full.snapshot.equipment.length>5);
});

test('mnożnik przedmiotów zmienia też statystyki bazowe, po wczytaniu bez mnożnika',async()=>{
 const plain=await loadFighter('wytrzymalosc','majin',500);
 const items={maxHpPct:3,defensePct:3};
 const boosted=await loadFighter('wytrzymalosc','majin',500,{items});
 // Sama baza: zwoje zerujemy mnożnikiem 1, więc porównujemy przedmiot bez zwojów.
 const base=f=>f.snapshot.equipment.reduce((n,i)=>n+(Number(i.maxHpPct)||0)-[...i.planBonuses??[],...i.lostBonuses??[]].reduce((m,[k,v])=>m+(k==='maxHpPct'?v:0),0),0);
 assert.ok(base(boosted)>base(plain));
});

test('buildy: komplet zwojów, 6 bonusów na energię, dozwolone umiejętności i układ walki',async()=>{
 for(const id of Object.keys(builds).filter(id=>id!=='czyste'))for(const race of Object.keys(races)){
  const worn=buildEquipment(id,race,500);
  for(const item of worn.filter(i=>i.attributes.plans))assert.deepEqual([item.attributes.plans.length,item.attributes.lost.length],[4,3],id+' '+item.equipment_slot);
  for(const energy of Object.values(worn.at(-1).attributes.wheel))assert.equal(energy.bonuses.length,6);
  for(const level of [100,500])assert.ok(Object.values(skillRanks(id,level)).reduce((a,b)=>a+b)<=level/5);
 }
 const ranks=skillRanks('atak',100);
 assert.ok(ranks.medytacja&&ranks.ogluszenie&&ranks.kowalstwo&&ranks.ki);
 const fighter=await loadFighter('atak','saiyan',500);
 const moves=fighter.moves.map(m=>m.kind==='technique'||m.kind==='transformation'?'tech:'+m.id:null);
 const techniques=fighter.moves.filter(m=>m.id).map(m=>({id:m.id,cooldownRounds:m.cooldownRounds}));
 assert.ok(moves.every((m,i)=>canPlaceCombatMove(moves,i,m,techniques)));
});

test('formy z pulą bonusów mają w PvM mnożnik statystyk z rozdanej puli',async()=>{
 const {loadPlayerSnapshot}=await import('../src/battle/player-snapshot.mjs');
 for(const [build,race] of [['atak','nameczanin'],['unik','saiyan']]){
  const state=characterState(build,race,500,{pvm:true});
  const snap=bonuses=>loadPlayerSnapshot(memoryClient({...state,transformation:{...state.transformation,bonuses}}),state.id,'balance{}',{mode:'pvm'});
  const full=await snap(state.transformation.bonuses),empty=await snap(null);
  assert.equal(full.formPool.stats,60);
  assert.ok(full.attributes.strength>empty.attributes.strength*30);
 }
});

test('judge: remisy, postać nie do pokonania i przewaga pierwszego ruchu',()=>{
 const t=(wins,losses,draws,first=0)=>({fights:wins+losses+draws,wins,losses,draws,rounds:10,oneShots:0,short:0,first});
 const ids=Object.keys(builds).filter(id=>id!=='czyste');
 const versus=Object.fromEntries(ids.map(a=>[a,Object.fromEntries(ids.map(b=>[b,t(5,5,0,8)]))]));
 const pairs={'atak:saiyan':{'atak:saiyan':t(5,5,0,8),'ki:saiyan':t(7,3,0)},'ki:saiyan':{'atak:saiyan':t(9,1,0),'ki:majin':t(0,10,0)}};
 const r={total:t(50,50,0),versus,pairs},clean=t(1,1,0);
 const j=judge(r,{total:clean});
 assert.deepEqual(j.unbeaten,['ki:saiyan']);
 assert.equal(j.first,80);
 assert.equal(j.ok,false);
 assert.equal(judge({...r,pairs:{}},{total:clean}).ok,true);
});

