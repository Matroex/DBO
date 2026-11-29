const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
function setup(){
 const values=new Map();
 const localStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)};
 const context=vm.createContext({window:{},localStorage,navigator:{},structuredClone});
 for(const file of ['local-post.js','gm-content.js'])
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../js',file),'utf8'),context);
 return {context,values,localStorage,post:context.window.DBILocalPost,content:context.window.DBIContent};
}
const plain=x=>JSON.parse(JSON.stringify(x));
test('invalid local content falls back to published data',()=>{
 const {context,values,content}=setup();
 context.window.DBI_GM_WORLD_DATA={revision:'r1',gmContent:{enemies:{wolf:{level:5}}}};
 for(const invalid of ['null','[]','42','{']){
  values.set('dboidle_gm_content_v1:r1',invalid);
  assert.deepEqual(plain(content.read()),{enemies:{wolf:{level:5}}});
 }
});
test('damaged section does not discard other overrides',()=>{
 const {context,values,content}=setup();
 context.window.DBI_GM_WORLD_DATA={revision:'r1',gmContent:{enemies:{wolf:{level:5}}}};
 values.set('dboidle_gm_content_v1:r1',JSON.stringify({enemies:[],chests:{box:[]}}));
 assert.deepEqual(plain(content.read()),{enemies:{wolf:{level:5}},chests:{box:[]}});
});
test('GM save requires an authorized session',async()=>{
 const {context,content,values}=setup();
 await assert.rejects(content.save(()=>{}),/Game Master/);
 context.window.DBIGmAccess={hasSession:()=>true};
 await content.save(data=>{data.enemies={wolf:{level:7}}});
 assert.deepEqual(JSON.parse(values.get('dboidle_gm_content_v1')),{enemies:{wolf:{level:7}}});
});
test('transaction rollback restores earlier keys',()=>{
 const {post,localStorage}=setup();
 localStorage.setItem('a','old');
 const original=localStorage.setItem;
 localStorage.setItem=(key,value)=>{if(key==='b')throw Error('quota');original(key,value)};
 assert.throws(()=>post.write([['a',1],['b',2]]),/quota/);
 assert.equal(localStorage.getItem('a'),'old');
 assert.equal(localStorage.getItem('b'),null);
});
test('fallback lock serializes async work and survives rejection',async()=>{
 const {post}=setup();
 const order=[];
 let release;
 const gate=new Promise(resolve=>{release=resolve});
 const first=post.lock(async()=>{order.push('first');await gate;throw Error('failure')});
 const second=post.lock(()=>{order.push('second');return 2});
 const rejected=assert.rejects(first,/failure/);
 await Promise.resolve();
 assert.deepEqual(order,['first']);
 release();
 await rejected;
 assert.equal(await second,2);
 assert.deepEqual(order,['first','second']);
});
test('shared loot schema enforces probability, quantity and chest limits',()=>{
 const {content}=setup();
 const row={id:'reward',chance:100,qty:4000};
 assert.equal(content.validLootTable([row],'box'),true);
 assert.equal(content.validLootTable([row],'reward'),false);
 assert.equal(content.validLootTable([row,{id:'other',chance:1,qty:1}]),false);
 assert.equal(content.validLootTable([]),true);
 for(const bad of [null,{...row,chance:101},{...row,qty:1.5},{...row,id:''}]){
  assert.equal(content.validLootRow(bad),false);
 }
});
test('enemy overrides retain zero values and reject unsupported fields',()=>{
 const {content}=setup();
 assert.deepEqual(plain(content.enemyOverride({level:0,gold:0,exp:42,name:'bad',stats:{hp:0,attack:12,speed:-1,defense:0,unknown:9},drops:[]})),{gold:0,exp:42,stats:{attack:12,defense:0},drops:[]});
 assert.equal(content.enemyOverride(null),null);
 assert.equal(content.enemyOverride([]),null);
});
test('invalid enemy loot does not erase default loot',()=>{
 const {content}=setup();
 assert.deepEqual(plain(content.enemyOverride({level:12,drops:[{id:'x',chance:101,qty:1}]})),{level:12});
});
test('recipe costs preserve distinct crafting, enhancement and evolution rules',()=>{
 const {content}=setup();
 const hasItem=id=>id==='ore';
 const materials=[{id:'ore',count:1}];
 const valid={gold:0,chance:100,materials};
 assert.equal(content.validRecipeCost(valid,hasItem),true);
 assert.equal(content.validRecipeCost({...valid,chance:0},hasItem),false);
 assert.equal(content.validRecipeCost({chance:0,materials},hasItem,{requireGold:false,allowZeroChance:true}),true);
 assert.equal(content.validRecipeCost({gold:0,materials},hasItem,{requireChance:false}),true);
 assert.equal(content.validRecipeCost({...valid,gold:-1},hasItem),false);
 assert.equal(content.validRecipeCost({...valid,materials:[...materials,...materials]},hasItem),false);
 assert.equal(content.validRecipeCost({...valid,materials:[{id:'missing',count:1}]},hasItem),false);
});
test('raw storage transaction preserves existing encoding and rolls back failed writes',()=>{
 const {post,localStorage}=setup();
 post.writeRaw([['gold','42'],['inventory','["ore"]']]);
 assert.equal(localStorage.getItem('gold'),'42');
 assert.equal(localStorage.getItem('inventory'),'["ore"]');
 const original=localStorage.setItem;
 localStorage.setItem=(key,value)=>{if(key==='positions')throw Error('quota');original(key,value)};
 assert.throws(()=>post.writeRaw([['gold','12'],['inventory','[]'],['positions','[]']]),/quota/);
 assert.equal(localStorage.getItem('gold'),'42');
 assert.equal(localStorage.getItem('inventory'),'["ore"]');
 assert.equal(localStorage.getItem('positions'),null);
});
test('dashboard normalizes damaged saves while preserving negative fame',()=>{
 const {context,values}=setup();
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/pulpit.js'),'utf8'),context);
 const dashboard=context.window.DBIPulpit,key='dboidle_dashboard_v1_hero';
 for(const raw of ['42','[]','null','{"fame":"Infinity"}']){
  values.set(key,raw);
  assert.equal(dashboard.read('hero').fame,500);
 }
 dashboard.setFame('hero',-20);
 dashboard.add('hero','pvpWins',1);
 assert.equal(dashboard.read('hero').fame,-20);
 assert.equal(dashboard.read('hero').pvpWins,1);
});

test('guild bonuses preserve level thresholds, building caps and cache isolation',()=>{
 const {context,values}=setup();
 vm.runInContext("window.addEventListener=()=>{};var document={addEventListener(){},createElement(){return {}},head:{append(){}}};var setInterval=()=>0;",context);
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/guild.js'),'utf8'),context);
 const guild=context.window.DBIGuild;
 const key='dboidle_guilds_v1';
 const record={id:'g1',name:'Guild',tag:'G',members:[{id:'hero',name:'Hero'}],level:39,buildings:{training:7,wars:99}};
 values.set(key,JSON.stringify([null,record]));
 let b=guild.bonusesFor('hero');
 assert.equal(b.hp,770);
 assert.equal(b.training,7);
 assert.equal(b.warLimitBonus,5);
 b.training=999;
 assert.equal(guild.bonusesFor('hero').training,7);
 record.level=40;
 values.set(key,JSON.stringify([record]));
 b=guild.bonusesFor('hero');
 assert.equal(b.hp,0);
 assert.equal(b.hpPct,1);
 assert.equal(b.statsPct,1);
 record.level=50;
 values.set(key,JSON.stringify([record]));
 assert.equal(guild.bonusesFor('hero').mobLevel,120);
 assert.equal(guild.bonusesFor('unknown').training,0);
});
