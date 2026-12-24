import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {loadOwnedTechniques,unlockQuestTechnique,validateTechniqueDefinition,techniqueAtLevel} from '../src/character/technique-catalog.mjs';
import {legacyTechniqueUpgrades} from '../src/character/technique-upgrade-rules.mjs';
import {resolveOwnedTechniqueMoves} from '../src/battle/duel-techniques.mjs';
import {resolveCombatLayout} from '../src/battle/combat-layout.mjs';
import {toForm,toData} from '../src/client/technique-form.mjs';
import {resolveTurn} from '../dist/domain/turn.js';
import {heroWorldAttack} from '../dist/domain/world-attacks.js';

// Tabela z taska [41], przepisana niezależnie od migracji: [obrażenia 1–5, koszt KI 1–5, cd].
const table={
 saiyan:{genki_dama:[[150,300,750,1500,2250],[100,300,500,1000,5000],12],galick_gun:[[110,220,550,1100,1650],[100,300,500,1000,5000],8],big_bang:[[130,260,650,1300,1950],[150,450,750,1500,7500],10],final_flash:[[180,360,900,1800,2700],[250,750,1250,2500,12500],15],stardust_breaker:[[100,200,500,1000,1500],[120,360,600,1200,6000],9],hakai:[[160,320,800,1600,2400],[300,900,1500,3000,15000],18]},
 ziemianin:{tnacy_dysk:[[100,200,500,1000,1500],[80,240,400,800,4000],7],kiko:[[200,400,1000,2000,3000],[100,300,500,1000,5000],12],solar_kamehameha:[[140,280,700,1400,2100],[150,450,750,1500,7500],10],rozproszone_ki:[[90,180,450,900,1350],[90,270,450,900,4500],6],wilczy_kiel:[[110,220,550,1100,1650],[60,180,300,600,3000],6],sterowana_kula:[[120,240,600,1200,1800],[110,330,550,1100,5500],9]},
 nameczanin:{sbc:[[250,500,1250,2500,3750],[200,600,1000,2000,10000],14],granat_swiatla:[[120,240,600,1200,1800],[120,360,600,1200,6000],9],masenko:[[110,220,550,1100,1650],[90,270,450,900,4500],7],regeneracja:[[0,0,0,0,0],[200,600,1000,2000,10000],12],wyssanie_zycia:[[90,180,450,900,1350],[150,450,750,1500,7500],10],uscisk:[[80,160,400,800,1200],[80,240,400,800,4000],8]},
 'demon-mrozu':{death_ball:[[180,360,900,1800,2700],[250,750,1250,2500,12500],15],super_nova:[[200,400,1000,2000,3000],[300,900,1500,3000,15000],18],planet_burst:[[220,440,1100,2200,3300],[400,1200,2000,4000,20000],21],uderzenie_novy:[[120,240,600,1200,1800],[120,360,600,1200,6000],9],telekineza:[[70,140,350,700,1050],[150,450,750,1500,7500],10]},
 majin:{cukierkowy_laser:[[50,100,250,500,750],[300,900,1500,3000,15000],18],atak_zaglady:[[100,200,500,1000,1500],[200,600,1000,2000,10000],14],wchloniecie:[[0,0,0,0,0],[300,900,1500,3000,15000],21],pochlanianie_ki:[[60,120,300,600,900],[50,150,250,500,2500],7],vaporize:[[140,280,700,1400,2100],[150,450,750,1500,7500],10],eksplozja_ki:[[190,380,950,1900,2850],[200,600,1000,2000,10000],14]},
};
const each=v=>[v,v,v,v,v];
// Wartości efektów na poziomach 1–5.
const effects={
 genki_dama:{'gather.bonusPct':[40,50,60,70,80],'gather.cooldownRounds':each(4)},
 galick_gun:{'crit.chancePct':[10,15,20,25,30],'crit.multiplier':each(1)},
 big_bang:{'stun.chancePct':[10,14,18,21,25]},
 final_flash:{'charge.turns':each(1),'pierce.pct':[20,28,35,43,50]},
 stardust_breaker:{shots:[2,3,3,4,4],'seriesBonus.pct':each(10)},
 hakai:{'execute.belowHpPct':each(25),'execute.bonusPct':[50,75,100,125,150]},
 tnacy_dysk:{rounds:each(3),'bleed.damagePct':[5,8,10,13,15]},
 kiko:{'hpCost.pct':each(10),'pierce.pct':each(30)},
 solar_kamehameha:{'stun.chancePct':[15,20,25,30,35]},
 rozproszone_ki:{shots:[3,4,5,6,7]},
 wilczy_kiel:{shots:each(3),rounds:each(2),'dodge.chancePct':[5,9,13,16,20]},
 sterowana_kula:{'boost.pct':[0,10,20,30,40]},
 sbc:{'charge.turns':each(3),'pierce.pct':[40,48,55,63,70]},
 granat_swiatla:{'stun.chancePct':each(20),'regenKi.pct':[5,8,10,13,15]},
 masenko:{'lifesteal.pct':[10,15,20,25,30]},
 regeneracja:{rounds:each(3),'regenHp.pct':[4,6,7,9,10]},
 wyssanie_zycia:{'lifesteal.pct':[50,63,75,88,100]},
 uscisk:{'stun.chancePct':[25,30,35,40,45],'lifesteal.pct':each(15)},
 death_ball:{rounds:each(3),'charge.turns':each(1),'bleed.damagePct':each(10)},
 super_nova:{'pierce.pct':[20,25,30,35,40]},
 planet_burst:{'charge.turns':each(2),'execute.belowHpPct':each(40),'execute.bonusPct':[25,38,50,63,75]},
 uderzenie_novy:{'crit.chancePct':[10,14,18,21,25],'crit.multiplier':each(2)},
 telekineza:{'stun.chancePct':[30,36,43,49,55]},
 cukierkowy_laser:{rounds:each(2),'stun.chancePct':[20,25,30,35,40]},
 atak_zaglady:{shots:[4,5,6,7,8]},
 wchloniecie:{'absorb.pct':[5,8,10,13,15],'absorb.rounds':each(5)},
 pochlanianie_ki:{'drainKi.pct':[10,14,18,21,25]},
 vaporize:{'lifesteal.pct':[10,14,18,21,25]},
 eksplozja_ki:{rounds:each(2),'hpCost.pct':each(10),'shield.pct':[10,15,20,25,30]},
};
const ids=Object.keys(effects);

const r={normalCritPct:120,techniqueCritPct:200,techniqueArmorPct:100,minimumDamagePct:10,armorDivisor:2};
const t={kiAttackFactor:0,intelligenceReductionFactor:0,maxIntelligenceReduction:.5,cooldownRounds:0};
const hit={attack:100,armor:0,attackerSpeed:0,defenderSpeed:0,technique:false,penetrationPct:0,criticalChancePct:0,criticalBonusPct:0,criticalReductionPct:0,averageDamagePct:0,outgoingRacePct:0,incomingRacePct:0,techniqueReductionPct:0,intelligenceReduction:0,guardReduction:0};
const big=1e7;
const fighter=(over={})=>({hp:big/2,ki:big/2,maxHp:big,maxKi:big,attack:100,armor:0,speed:100,intelligence:100,kiStat:100,techniquePvm:0,techniquePvp:0,techniqueValuePct:0,techniqueDamagePct:0,normal:hit,technique:hit,stunChancePct:0,stunResistancePct:0,bleedTurns:0,bleedDamage:0,stunTurns:0,guardTurns:0,guardReduction:0,lastTechniqueRound:{},...over});
const normal={kind:'normal'};
const at5=(defs,id)=>techniqueAtLevel({...defs[id],level:5});
// Ruch jak z układu walki: „Zbieranie” albo „Użycie”.
const moveOf=(defs,id,prefix='tech')=>{const owned=[at5(defs,id)];return resolveOwnedTechniqueMoves(resolveCombatLayout([prefix+':'+id,...Array(20).fill(null)],{},owned),owned)[0];};
// Runda, w której technika uderza (po ładowaniu), z podanym losowaniem.
function fire(defs,id,{a=fighter(),d=fighter(),random=()=>0.99,mode='pvm'}={}){
 const move=moveOf(defs,id),shotRound=1+(move.effects?.charge?.turns??0);
 let x=resolveTurn(r,t,a,d,move,1,mode,random);
 for(let round=2;round<=shotRound;round++){
  assert.equal(x.events.some(e=>e.kind==='technique'),false,id+': strzał przed końcem ładowania');
  x=resolveTurn(r,t,x.actor,x.target,normal,round,mode,random);
 }
 return x;
}
const dealt=x=>x.events.filter(e=>e.kind==='technique').reduce((s,e)=>s+e.damage,0);
const close=(actual,expected,message)=>assert.ok(Math.abs(actual-expected)<1e-6,message+': '+actual+' != '+expected);

const url=process.env.DATABASE_URL;
const migration=new URL('../migrations/197_race_battle_techniques.sql',import.meta.url);
async function published(c){
 const {rows}=await c.query("SELECT d.definition_id,d.data,d.revision_id FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id AND r.status='published' WHERE d.kind='technique'");
 return {revisionId:rows[0].revision_id,raw:Object.fromEntries(rows.map(x=>[x.definition_id,x.data]))};
}
const validated=raw=>Object.fromEntries(Object.entries(raw).map(([id,d])=>[id,validateTechniqueDefinition(d,id)]));
async function definitions(){
 const pool=new pg.Pool({connectionString:url});
 try{return validated((await published(pool)).raw);}finally{await pool.end();}
}

test('[41b] 29 technik z tabeli: rasy, 5 poziomów, wymagania, kreator, własność dla 5 ras',async()=>{
 const pool=new pg.Pool({connectionString:url});
 try{
  const {revisionId,raw}=await published(pool),defs=validated(raw);
  assert.equal(ids.length,29);
  for(const [race,list] of Object.entries(table))for(const [id,[damage,ki,cd]] of Object.entries(list)){
   const d=defs[id];assert.ok(d,id);
   assert.deepEqual(d.races,[race],id);assert.ok(d.description.length>20,id+' opis');
   assert.deepEqual(d.levels.map(l=>l.baseDamage),damage,id);
   assert.deepEqual(d.levels.map(l=>l.costKi),ki,id);
   assert.deepEqual([d.cost,d.baseDamage,d.cooldownMs,d.cooldownRounds],[ki[0],damage[0],cd*2000,cd],id);
   for(const [i,l] of d.levels.entries()){
    assert.deepEqual([l.cooldownMs,l.cooldownRounds],[cd*2000,cd],id);
    const flat=Object.fromEntries(Object.entries(l.effects??{}).flatMap(([name,values])=>Object.entries(values).map(([k,v])=>[name+'.'+k,v])));
    if(l.shots)flat.shots=l.shots;if(l.durationRounds>1)flat.rounds=l.durationRounds;
    assert.deepEqual(flat,Object.fromEntries(Object.entries(effects[id]).map(([k,v])=>[k,v[i]])),id+' poziom '+(i+1));
    assert.equal(!!l.effects?.unavoidable,id==='sterowana_kula',id);
   }
   assert.deepEqual(d.upgrades.map(u=>[u.to,u.level,u.kiStat,u.gold,u.particles.zenkai,u.particles.kaio]),
    [[2,250,200,5000,500,500],[3,500,1000,50000,1500,1500],[4,800,5000,500000,5000,5000],[5,1000,10000,5000000,10000,10000]],id);
   // Otwarcie w kreatorze i zapis bez zmian.
   assert.deepEqual(validateTechniqueDefinition(toData(toForm(raw[id],legacyTechniqueUpgrades)),id),d,id+' zapis w kreatorze');
  }
  const {rows:[account]}=await pool.query("INSERT INTO accounts(login,password_hash) VALUES($1,'test') RETURNING id",['rt_'+randomUUID()]);
  for(const [slot,[race,list]] of Object.entries(table).entries()){
   const {rows:[hero]}=await pool.query("INSERT INTO characters(account_id,name,race_id,slot,level,experience,creation_revision_id) VALUES($1,$2,$3,$4,10,0,$5) RETURNING id",[account.id,'Rt '+randomUUID().slice(0,8),race,slot,revisionId]);
   for(const id of ids)assert.equal((await unlockQuestTechnique(pool,{characterId:hero.id,revisionId,techniqueId:id,amount:1})).unlocked,id in list,race+' '+id);
   assert.deepEqual((await loadOwnedTechniques(pool,hero.id,revisionId,{all:true})).map(x=>x.id).sort(),Object.keys(list).sort(),race);
  }
 }finally{await pool.end();}
});

test('[41b] ponowne wgranie nie nadpisuje treści z serwera, Fali, Kaioken ani Działa KI',async()=>{
 const pool=new pg.Pool({connectionString:url}),c=await pool.connect();
 try{
  await c.query('BEGIN');
  const before=await published(c),edited={...before.raw.genki_dama,name:'Zmienione na serwerze'};
  await c.query('SET LOCAL session_replication_role=replica');
  await c.query("UPDATE content_definitions SET data=$2::jsonb WHERE revision_id=$1 AND kind='technique' AND definition_id='genki_dama'",[before.revisionId,JSON.stringify(edited)]);
  await c.query('SET LOCAL session_replication_role=origin');
  await c.query(await readFile(migration,'utf8'));
  const after=await published(c);
  assert.notEqual(after.revisionId,before.revisionId);
  assert.deepEqual(after.raw,{...before.raw,genki_dama:edited});
 }finally{await c.query('ROLLBACK');c.release();await pool.end();}
});

test('[41b] walka turowa: każdy efekt działa jak w tabeli (poziom 5)',async()=>{
 const defs=await definitions();
 const base=id=>at5(defs,id).baseDamage;
 const kinds=x=>x.events.map(e=>e.kind);

 // Genki Dama: zbieranie bez ataku, potem +80%.
 const gather=resolveTurn(r,t,fighter(),fighter(),moveOf(defs,'genki_dama','gather'),1,'pvm',()=>.99);
 assert.deepEqual(kinds(gather),['gather']);
 close(dealt(resolveTurn(r,t,gather.actor,gather.target,moveOf(defs,'genki_dama'),2,'pvm',()=>.99)),base('genki_dama')*1.8,'genki');
 // Krytyk: +30 pkt proc. (Galick, zwykły mnożnik) i 25% z mnożnikiem 2 (Uderzenie Novy).
 for(const [id,chance] of [['galick_gun',30],['uderzenie_novy',25]]){
  assert.equal(fire(defs,id,{random:()=>(chance-1)/100}).events[0].critical,true,id);
  assert.equal(fire(defs,id,{random:()=>(chance+1)/100}).events[0].critical,false,id);
  close(dealt(fire(defs,id,{random:()=>0})),base(id)*2,id);
 }
 // [46b] Ogłuszenie i przebicie działają malejąco: z p% z tabeli działa p/(p+100).
 const works=p=>100*p/(p+100);
 // Ogłuszenie: szansa i liczba straconych tur.
 for(const [id,pct,turns] of [['big_bang',25,1],['solar_kamehameha',35,1],['granat_swiatla',20,1],['uscisk',45,1],['telekineza',55,1],['cukierkowy_laser',40,2]]){
  const chance=works(pct);
  assert.equal(fire(defs,id,{random:()=>(chance-1)/100}).target.stunTurns,turns,id);
  assert.equal(fire(defs,id,{random:()=>(chance+1)/100}).target.stunTurns,0,id);
 }
 // Przebicie obrony: tyle co przy pancerzu zmniejszonym o dany %.
 for(const [id,pct] of [['final_flash',50],['kiko',30],['sbc',70],['super_nova',40]]){
  const armored=dealt(fire(defs,id,{d:fighter({armor:base(id)})}));
  const plain={...moveOf(defs,id),effects:undefined};
  close(armored,dealt(resolveTurn(r,t,fighter(),fighter({armor:base(id)*(1-works(pct)/100)}),plain,1,'pvm',()=>.99)),id);
 }
 // Serie: liczba ciosów i suma obrażeń.
 for(const [id,shots,total] of [['stardust_breaker',4,1.4],['rozproszone_ki',7,1],['wilczy_kiel',3,1],['atak_zaglady',8,1]]){
  const x=fire(defs,id);
  assert.equal(x.events.filter(e=>e.kind==='technique').length,shots,id);close(dealt(x),base(id)*total,id);
 }
 assert.deepEqual(fire(defs,'wilczy_kiel').actor.evade,{pct:20,turns:2});
 // Dobicie: tylko poniżej progu.
 for(const [id,below,bonus] of [['hakai',25,150],['planet_burst',40,75]]){
  close(dealt(fire(defs,id,{d:fighter({hp:big*(below-1)/100})})),base(id)*(1+bonus/100),id);
  close(dealt(fire(defs,id,{d:fighter({hp:big*(below+1)/100})})),base(id),id);
 }
 // Krwawienie: 3 tury, % trafienia.
 for(const [id,pct] of [['tnacy_dysk',15],['death_ball',10]]){
  const x=fire(defs,id);
  assert.equal(x.target.bleedTurns,3,id);close(x.target.bleedDamage,base(id)*pct/100,id);
 }
 // Nie do uniknięcia.
 const dodger=()=>fighter({evade:{pct:90,turns:2}});
 close(dealt(fire(defs,'sterowana_kula',{d:dodger(),random:()=>0})),base('sterowana_kula')*1.4,'sterowana_kula');
 // Premia liczy się od całego ataku, także od części z KI, i tylko dla tego ataku.
 const kiRules={...t,kiAttackFactor:1.25},orb=resolveTurn(r,kiRules,fighter(),fighter(),moveOf(defs,'sterowana_kula'),1,'pvm',()=>.99);
 close(dealt(orb),(base('sterowana_kula')+100*1.25)*1.4,'premia z KI');
 close(resolveTurn(r,kiRules,orb.actor,fighter(),normal,2,'pvm',()=>.99).events[0].damage,100,'zwykły atak bez premii');
 assert.deepEqual(kinds(fire(defs,'galick_gun',{d:dodger(),random:()=>0})),['dodge']);
 // Koszt 10% aktualnego HP i tarcza 30% maks. HP.
 for(const id of ['kiko','eksplozja_ki'])assert.equal(fire(defs,id).actor.hp,big/2*.9,id);
 assert.equal(fire(defs,'eksplozja_ki').actor.techShield,big*.3);assert.equal(fire(defs,'eksplozja_ki').actor.techShieldTurns,2);
 // Leczenie z obrażeń.
 for(const [id,pct] of [['masenko',30],['wyssanie_zycia',100],['uscisk',15],['vaporize',25]])
  close(fire(defs,id).actor.hp,big/2+base(id)*pct/100,id);
 // Regeneracja: bez ciosu, 10% maks. HP przez 3 własne tury.
 let x=fire(defs,'regeneracja');
 assert.equal(x.target.hp,big/2);
 const healed=[];
 let a=x.actor;
 for(let round=2;round<=5;round++){const before=a.hp;a=resolveTurn(r,t,a,fighter(),normal,round,'pvm',()=>.99).actor;healed.push(a.hp-before);}
 assert.deepEqual(healed,[big*.1,big*.1,big*.1,0]);
 // Granat: 15% maks. KI na początku następnej tury, raz.
 x=fire(defs,'granat_swiatla');
 a=resolveTurn(r,t,x.actor,x.target,normal,2,'pvm',()=>.99).actor;
 close(a.ki-x.actor.ki,big*.15,'granat KI');
 assert.equal(resolveTurn(r,t,a,x.target,normal,3,'pvm',()=>.99).actor.ki,a.ki);
 // Pochłanianie KI: 25% maks. KI przeciwnika.
 x=fire(defs,'pochlanianie_ki');
 assert.equal(x.target.ki,big/2-big*.25);
 assert.equal(x.actor.ki,big/2-at5(defs,'pochlanianie_ki').cost+big*.25);
 // Wchłonięcie: 15% statystyk na 5 tur, bez ciosu.
 x=fire(defs,'wchloniecie',{d:fighter({attack:200,armor:100,speed:100,intelligence:100,kiStat:100})});
 assert.equal(x.target.hp,big/2);assert.deepEqual(x.actor.absorbed,{turns:5,attack:30,armor:15,speed:15,intelligence:15,ki:15});
});

test('[41b] mapa: każda z 29 technik odpala, płaci KI i nakłada swoje efekty',async()=>{
 const defs=await definitions();
 for(const id of ids){
  const wave=at5(defs,id),fx=wave.effects??{};
  const h={hp:big/2,maxHp:big,ki:big/2,maxKi:big,nextWaveAt:0,waveEnabled:true,techniqueId:id,attack:100,techniquePvm:0,techniqueKi:0,techniqueIntelligence:100,techniqueValuePct:0,techniqueDamagePct:0,stunPct:0,bleedPct:0,bossDamagePct:0,waveDefinition:wave};
  const e={id:'e',hp:big/2,max:big,speed:0,intelligence:100,stats:{ki:100},stunResistancePct:0,stunnedUntil:0,bleedTicks:0,bleedDamage:0,nextBleedAt:null,nextAttack:3000,rewarded:false};
  let x,hpBefore=h.hp,enemyBefore=e.hp;
  for(let turn=0;turn<6&&!x?.wave;turn++){
   hpBefore=h.hp;enemyBefore=e.hp;
   x=heroWorldAttack(r,t,h,[e],turn*100,()=>({...hit,armor:50}),()=>0,{boss:false,storySoldier:false,guardian:false,enemyAttack:()=>200});
  }
  assert.equal(x.wave,true,id);
  assert.ok(h.nextWaveAt>=wave.cooldownMs,id+' odnowienie');
  if(!fx.drainKi&&!fx.regenKi)assert.equal(h.ki,big/2-wave.cost,id+' KI');
  if(wave.baseDamage>0)assert.ok(e.hp<enemyBefore,id+' obrażenia');else assert.equal(e.hp,enemyBefore,id);
  if(wave.shots)assert.equal(x.results.length,wave.shots,id);
  if(fx.gather)assert.equal(h.gathered[id],0,id);
  if(fx.stun)assert.equal(e.fx.stunTurns,wave.durationRounds,id);
  if(fx.bleed)assert.equal(e.fx.bleedTurns,wave.durationRounds,id);
  if(fx.lifesteal)assert.ok(h.hp>hpBefore,id);
  if(fx.hpCost&&!fx.shield)assert.ok(h.hp<hpBefore,id);
  if(fx.shield)assert.equal(h.techShield,big*fx.shield.pct/100,id);
  if(fx.dodge)assert.equal(h.evade.pct,fx.dodge.chancePct,id);
  if(fx.regenHp)assert.equal(h.regenHp.turns,3,id);
  if(fx.regenKi)assert.equal(h.regenKi.pct,fx.regenKi.pct,id);
  if(fx.drainKi)assert.ok(h.ki>big/2-wave.cost,id);
  if(fx.absorb)assert.equal(h.absorbed.attack,30,id);
  if(fx.crit)assert.equal(x.results[0].critical,true,id);
  // Ten sam cios z premią i bez: premia +40% całego ataku.
  if(fx.boost){
   const shot=boost=>heroWorldAttack(r,{...t,kiAttackFactor:1.25},{...h,ki:big/2,nextWaveAt:0,techniqueKi:100,waveDefinition:{...wave,effects:{...fx,boost}}},[{...e,hp:big/2}],0,()=>hit,()=>.99,{boss:false,storySoldier:false,guardian:false}).results[0].actual;
   close(shot(fx.boost),shot({pct:0})*1.4,id+' premia');
  }
 }
});
