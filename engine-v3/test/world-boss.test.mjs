import test from 'node:test';
import assert from 'node:assert/strict';
import {makeBossPath,rollBossLoot,rollEssenceQuality,worldBossStats} from '../src/battle/world-boss.mjs';
import {bossPosition,bossSpeed} from '../src/client/world-boss-path.mjs';
import {validateWorldBosses,worldBossDefaults,bossPortrait} from '../src/content/world-boss-rules.mjs';
import {validateWorldStep} from '../src/battle/world-movement.mjs';
const seeded=(seed=1)=>()=>(seed=(seed*16807)%2147483647)/2147483647;

test('boss walks a path that stays clear of walls and is a function of time',()=>{
 const geometry={width:640,height:480,blocked:[[300,0,340,400]]},map={portals:[{x:100,y:100}]};
 const path=makeBossPath({map,geometry},5*60*bossSpeed,seeded(7));
 assert.ok(path.length>10);
 for(let i=1;i<path.length;i++)validateWorldStep(geometry,{x:path[i-1][0],y:path[i-1][1]},{x:path[i][0],y:path[i][1]},10000);
 assert.deepEqual(bossPosition(path,1000,1000),{x:path[0][0],y:path[0][1]});
 const a=bossPosition(path,0,10000),b=bossPosition(path,0,11000);
 assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<=bossSpeed+1e-6);
});
test('essence quality is the best tier that hit, loot rolls respect weights and count',()=>{
 const chances=worldBossDefaults.essenceChances;
 assert.equal(rollEssenceQuality(chances,()=>0.999),'common');
 assert.equal(rollEssenceQuality(chances,()=>0),'mythic');
 assert.equal(rollEssenceQuality(chances,()=>0.3),'rare');
 const rows=[{itemId:'a',weight:1,quantity:2},{itemId:'b',weight:3,quantity:1}];
 assert.deepEqual(rollBossLoot(rows,10,()=>0).length,10);
 assert.equal(rollBossLoot(rows,1,()=>0.9)[0].itemId,'b');
 assert.deepEqual(rollBossLoot([],10),[]);
});
test('boss copies the attacker with the configured surplus',()=>{
 const snapshot={bonuses:{critChance:10,critDamage:20,armorPenetration:4,criticalDamageReduction:2,stunResistance:80},armor:100,
  attributes:{strength:10,speed:20,endurance:30,intelligence:40,ki:50},equipment:[{damageReductionPct:20}]};
 const s=worldBossStats(snapshot,{speed:20,attack:100,attackMax:200,maxHp:1000,attackSpeedPct:10},50,'saiyan');
 assert.equal(s.hp,1500);assert.equal(s.attack,225);assert.equal(s.defense,150);assert.equal(s.critChance,15);
 assert.equal(s.stunResistancePct,100);assert.equal(s['raceReduction_saiyan'],30);
 // [46b] Krzywa liczy się w silniku, więc kopia nie ma mniej niż gracz.
 const big=worldBossStats({...snapshot,bonuses:{...snapshot.bonuses,armorPenetration:200},equipment:[{damageReductionPct:200}]},{speed:20,attack:100,attackMax:200,maxHp:1000,attackSpeedPct:10},50,'saiyan');
 assert.equal(big.armorPenetration,300);assert.equal(big['raceReduction_saiyan'],300);
});
test('creator rules reject broken values',()=>{
 const boss={id:'x',name:'X',image:bossPortrait('Książę Saiyan Vegeta'),essence:'e',respawnMinutes:360,maps:[],loot:[{itemId:'a',weight:1,quantity:1}]};
 assert.equal(boss.image,'assets/ui/moby/ksiaze-saiyan-vegeta.webp');
 const rules={...worldBossDefaults,bosses:[boss]};
 validateWorldBosses(rules);
 assert.throws(()=>validateWorldBosses({...rules,bosses:[{...boss,loot:[{itemId:'a',weight:0,quantity:1}]}]}));
 assert.throws(()=>validateWorldBosses({...rules,bosses:[{...boss,loot:Array(101).fill(boss.loot[0])}]}));
 assert.throws(()=>validateWorldBosses({...rules,bosses:[boss,boss]}));
});
