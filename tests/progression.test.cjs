// Run: node --test tests/progression.test.cjs
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../js/app.js'),'utf8');
const gm=fs.readFileSync(path.join(__dirname,'../js/gm-access.js'),'utf8');
const context=vm.createContext({window:{}});
vm.runInContext(gm,context);
const start=source.indexOf('const DBI_MAX_LEVEL=');
const end=source.indexOf('function dbiDoublePvmExp(');
assert.ok(start>=0&&end>start,'Progression source not found');
vm.runInContext(source.slice(start,end),context);
const run=(expression)=>JSON.parse(vm.runInContext('JSON.stringify('+expression+')',context));
test('EXP curve boundaries remain unchanged',()=>{
 assert.deepEqual(run('[1,50,51,100,101,200,201,500].map(dbiRequiredExp)'),[1000,50000,52000,150000,155000,650000,682500,0]);
});
test('partial experience and multiple level gains',()=>{
 assert.deepEqual(run('dbiAdvanceProgress(1,100,200)'),{level:1,exp:300,accepted:200});
 assert.deepEqual(run('dbiAdvanceProgress(1,900,2200)'),{level:3,exp:100,accepted:2200});
});
test('maximum level discards excess experience',()=>{
 assert.deepEqual(run('dbiAdvanceProgress(499,dbiRequiredExp(499)-10,100)'),{level:500,exp:0,accepted:10});
 assert.deepEqual(run('dbiAdvanceProgress(500,42,100)'),{level:500,exp:0,accepted:0});
});
test('invalid and legacy progress is normalized',()=>{
 assert.deepEqual(run('dbiAdvanceProgress(NaN,Infinity,NaN)'),{level:1,exp:0,accepted:0});
 assert.deepEqual(run('dbiAdvanceProgress(1,1100,0)'),{level:2,exp:100,accepted:0});
});
test('mob experience quality and level difference',()=>{
 assert.deepEqual(run('[dbiMobExp(10,10),dbiMobExp(10,10,"(silny)"),dbiMobExp(10,10,"(super)"),dbiMobExp(10,15),dbiMobExp(10,1)]'),[60,110,160,1,66]);
});

const skillStart=source.indexOf('const DBI_SKILL_NODES=');
const skillEnd=source.indexOf('function dbiSkillSpend(',skillStart);
assert.ok(skillStart>=0&&skillEnd>skillStart);
const skillContext=vm.createContext({});
vm.runInContext(source.slice(skillStart,skillEnd),skillContext);
const skillRun=expression=>JSON.parse(vm.runInContext('JSON.stringify('+expression+')',skillContext));
test('skill ranks, spent points and prerequisites use the same limits',()=>{
 assert.deepEqual(skillRun('[dbiSkillRank({medytacja:Infinity},"medytacja"),dbiSkillRank({medytacja:11},"medytacja"),dbiSkillRank({medytacja:2.9},"medytacja"),dbiSkillSpent({medytacja:6,trening:2,unknown:10})]'),[0,10,2,8]);
 assert.equal(skillRun('dbiSkillCanUnlock(DBI_SKILL_BY_ID.trening,{medytacja:1})'),true);
 assert.equal(skillRun('dbiSkillCanUnlock(DBI_SKILL_BY_ID.trening,{medytacja:Infinity})'),false);
});
test('skill bonuses retain level six thresholds',()=>{
 assert.deepEqual(skillRun('[5,6,10].map(rank=>{const b=dbiSkillBonuses({medytacja:rank,trening:rank,kowalstwo:rank});return [b.stats,b.attack,b.trainingBase,b.trainingResult,b.upgrade,b.materialDiscount]})'),[[250,0,5,0,5,0],[300,5,6,1,6,1],[500,25,10,5,10,1]]);
});

test('technique ranks are consistent for legacy and malformed saves',()=>{
 const start=source.indexOf('function dbiTechniqueRank(');
 const end=source.indexOf('function dbiTechniqueUnlocked(',start);
 assert.ok(start>=0&&end>start);
 const ctx=vm.createContext({});
 vm.runInContext(source.slice(start,end),ctx);
 assert.equal(vm.runInContext('JSON.stringify([undefined,null,0,1,2.9,5,9,Infinity,"bad"].map(value=>dbiTechniqueRank({t:value},"t")))',ctx),'[1,1,1,1,2,5,5,1,1]');
});

test('daily progress resets on date change and normalizes corrupted counters',()=>{
 const start=source.indexOf('function dbiDailyCount(');
 const end=source.indexOf('function dbiDailyRecord(',start);
 assert.ok(start>=0&&end>start);
 const values=new Map();
 const ctx=vm.createContext({localStorage:{getItem:key=>values.get(key)??null},DBI_DAILY_KEY:'daily',DBI_WALLET_KEY:'wallet',dbiToday:()=> '2026-11-29'});
 vm.runInContext(source.slice(start,end),ctx);
 const run=expr=>JSON.parse(vm.runInContext('JSON.stringify('+expr+')',ctx));
 values.set('daily',JSON.stringify({day:'2026-11-29',kills:15.9,bosses:-1,quests:'Infinity',claimed:[true,false,true,true]}));
 assert.deepEqual(run('dbiDailyRead()'),{day:'2026-11-29',kills:15,bosses:0,quests:0,claimed:[true,false,true],points:0});
 values.set('daily',JSON.stringify({day:'2026-11-28',kills:100,claimed:[true,true,true]}));
 assert.deepEqual(run('dbiDailyRead()'),{day:'2026-11-29',kills:0,bosses:0,quests:0,claimed:[false,false,false],points:0});
 values.set('wallet',JSON.stringify({coins:'12',activityPoints:-5,signs:null,extra:'keep'}));
 assert.deepEqual(run('dbiWalletRead()'),{coins:12,activityPoints:0,signs:[],extra:'keep'});
});
test('training recovery retains valid finished sessions and rejects malformed sessions',()=>{
 const start=source.indexOf('const DBI_TRAINING_TYPES=');
 const end=source.indexOf('function dbiTrainingWrite(',start);
 assert.ok(start>=0&&end>start);
 let raw='{}';
 const ctx=vm.createContext({dbiActive:{id:'hero'},localStorage:{getItem:()=>raw}});
 vm.runInContext(source.slice(start,end),ctx);
 const valid={attribute:'Siła',hours:1,startedAt:1000,endsAt:3601000,reward:25};
 raw=JSON.stringify({body:valid,soul:{...valid,attribute:'KI',hours:999}});
 assert.deepEqual(JSON.parse(vm.runInContext('JSON.stringify(dbiTrainingRead())',ctx)),{body:valid});
 raw=JSON.stringify({body:{...valid,attribute:'KI'},soul:{...valid,attribute:'KI',endsAt:0}});
 assert.equal(vm.runInContext('JSON.stringify(dbiTrainingRead())',ctx),'{}');
});

test('experience grants restore previous progress when persistence fails',()=>{
 const begin=source.indexOf('function dbiGainExp(');
 const finish=source.indexOf('// v2.0',begin);
 assert.ok(begin>=0&&finish>begin);
 const ctx=vm.createContext({level:1,exp:900,DBI_MAX_LEVEL:500,dbiExpMultiplier:()=>1,dbiSkillBonuses:()=>({mobExp:0,doublePvmExp:0}),dbiMainBonus:()=>0,dbiAdvanceProgress:(l,e,a)=>({level:l+Math.floor((e+a)/1000),exp:(e+a)%1000,accepted:a}),dbiSaveProgress:()=>false,renderExp:()=>{throw Error('HUD updated before save')}});
 vm.runInContext(source.slice(begin,finish),ctx);
 assert.equal(vm.runInContext('dbiGainExp(200)',ctx),0);
 assert.equal(vm.runInContext('dbiGrantMobKills(3,1)',ctx),0);
 assert.equal(ctx.level,1);
 assert.equal(ctx.exp,900);
 assert.equal(vm.runInContext('dbiGrantMobKills(Infinity)',ctx),0);
 ctx.dbiSaveProgress=()=>true;
 ctx.renderExp=()=>{};
 assert.equal(vm.runInContext('dbiGainExp(200)',ctx),200);
 assert.equal(ctx.level,2);
 assert.equal(ctx.exp,100);
});
