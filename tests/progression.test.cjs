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
