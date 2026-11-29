const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
function setup(initial){
 const start=1000000,key='dboidle_spiritual_v1_test';
 let now=start,writes=0;
 const values=new Map([[key,JSON.stringify(initial)]]);
 const context=vm.createContext({window:{},Date:{now:()=>now},Math:Object.assign(Object.create(Math),{random:()=>0}),localStorage:{getItem:k=>values.get(k)??null,setItem:(k,v)=>{writes++;values.set(k,v)}}});
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/spiritual.js'),'utf8'),context);
 return {engine:context.window.DBISpiritual,advance:ms=>{now=start+ms},writes:()=>writes};
}
test('learning settles each minute only once and grants first rank',()=>{
 const s=setup({level:1,points:0,session:{start:1000000,end:1300000,minutes:5,processed:0}});
 s.advance(60000);
 assert.equal(s.engine.settle().points,1);
 assert.equal(s.engine.settle().points,1);
 assert.equal(s.writes(),1);
 s.advance(300000);
 const result=s.engine.settle();
 assert.equal(result.level,2);
 assert.equal(result.bonuses.stats,1);
 assert.equal(result.session,null);
 assert.equal(s.engine.settle().level,2);
 assert.equal(s.writes(),2);
});
test('damaged learning sessions cannot grant unbounded rewards',()=>{
 const s=setup({level:1,points:'Infinity',bonuses:{stats:999},session:{start:0,end:1,minutes:999999,processed:0}});
 const result=s.engine.settle();
 assert.equal(result.points,0);
 assert.equal(result.bonuses.stats,5);
 assert.equal(result.session,null);
 assert.equal(s.writes(),0);
});
