const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../js/story-combat.js'),'utf8');
function setup(random=.5){
 const window={};
 vm.runInNewContext(source,{window,document:{createElement:()=>({}),head:{appendChild(){}}},Math:Object.assign(Object.create(Math),{random:()=>random})});
 return window;
}
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8,`${actual} != ${expected}`);
test('normal and technique critical multipliers remain distinct',()=>{
 const {DBICombatHit:hit}=setup();
 near(hit(100,0,{critChance:100,critDamage:1}).damage,121);
 near(hit(100,0,{techniqueCritChance:100,techniqueCritDamage:1},true).damage,201);
});
test('armor penetration applies to total armor',()=>{
 const {DBICombatHit:hit}=setup();
 near(hit(100,100,{armorPenetration:50}).damage,75);
 near(hit(100,100,{armorPenetration:50},true).damage,95);
});
test('dodge switches to relative speed at one million',()=>{
 const {DBICombatHit:hit}=setup(.5);
 assert.equal(hit(100,0,{speed:1000000},false,0,{speed:1900000}).dodged,true);
 assert.equal(hit(100,0,{speed:10000},false,0,{speed:20000}).dodged,undefined);
 assert.equal(setup(0).DBICombatHit(100,0,{speed:10000},false,0,{speed:20000}).dodged,true);
});
test('stun resistance reduces effective probability',()=>{
 const {DBICombatStunChance:chance}=setup();
 near(chance(40,25),30);
 near(chance(40,100),0);
});
test('simulated combat ends in victory or a bounded draw',()=>{
 const {DBIStoryCombat:combat}=setup();
 assert.equal(combat.simulate({attack:100,maxHp:100},{attack:1,maxHp:10}).outcome,'win');
 const draw=combat.simulate({attack:0,maxHp:100},{attack:0,maxHp:100});
 assert.equal(draw.outcome,'draw');
 assert.equal(draw.log.length,42);
});
test('faster fighter acts first and a lethal attack ends the round',()=>{
 const {DBIStoryCombat:combat}=setup();
 const result=combat.simulate({name:'P',speed:1,attack:100,maxHp:10},{name:'E',speed:2,attack:100,maxHp:10});
 assert.equal(result.outcome,'loss');
 assert.equal(result.log.length,1);
 assert.match(result.log[0],/^Runda 1: E:/);
});
test('equal speed retains player priority',()=>{
 const {DBIStoryCombat:combat}=setup();
 const result=combat.simulate({name:'P',speed:1,attack:100,maxHp:10},{name:'E',speed:1,attack:100,maxHp:10});
 assert.equal(result.outcome,'win');
 assert.equal(result.log.length,1);
});
test('invalid direct combat inputs cannot produce negative damage',()=>{
 const {DBICombatHit:hit}=setup();
 near(hit(Infinity,0,{}).damage,0);
 near(hit(100,0,{},false,0,{guardTurns:2,guardReduction:2}).damage,0);
 near(hit(100,0,{},false,2).damage,0);
 near(hit(100,0,{},false,0,{},-2).damage,100);
});

test('combat layout validates unlocked moves and cooldown spacing',()=>{
 const app=fs.readFileSync(path.join(__dirname,'../js/app.js'),'utf8');
 const start=app.indexOf('const DBI_COMBAT_COOLDOWNS=');
 const end=app.indexOf('function dbiCombatLayoutGet(',start);
 assert.ok(start>=0&&end>start);
 const ctx=vm.createContext({});
 vm.runInContext(app.slice(start,end),ctx);
 const result=vm.runInContext(`(()=>{
  const raw=Array(25).fill(null);
  raw[0]='tech:fala_uderzeniowa';raw[13]=raw[0];raw[14]=raw[0];
  raw[1]='skill:bron';raw[2]=raw[1];raw[3]=raw[1];
  raw[4]='tech:locked';raw[22]='skill:bron';
  const moves=dbiCombatNormalizeMoves(raw,new Set([raw[0],raw[1]]));
  return JSON.stringify([moves.length,moves.map((id,i)=>id?i:null).filter(i=>i!==null),dbiCombatNormalizeMoves({0:raw[0]}).every(id=>id===null)]);
 })()`,ctx);
 assert.deepEqual(JSON.parse(result),[21,[0,1,3,14],true]);
});
