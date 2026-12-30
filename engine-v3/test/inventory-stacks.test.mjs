import test from 'node:test';
import assert from 'node:assert/strict';
import {planRestack} from '../src/inventory/repository.mjs';
const row=(id,bag_slot,extra={})=>({id,definition_id:'belt',quality_id:'common',upgrade_level:0,quantity:'1',attributes:{},bag_slot,definition:{slot:'pas',stackable:false},...extra});
test('identical equipment joins the cell of the larger stack',()=>{
 assert.deepEqual(planRestack([row('new',0),row('a',5),row('b',5)]),{moves:[{id:'new',bag_slot:5}],merges:[]});
});
test('a different upgrade or bonus never shares a stack',()=>{
 assert.deepEqual(planRestack([row('a',0),row('b',1,{upgrade_level:1}),row('c',2,{attributes:{reinforced:true}})]),{moves:[],merges:[]});
});
test('an upgraded piece keeps the cell and the rest of the stack moves to the nearest free one',()=>{
 const plan=planRestack([row('a',7),row('b',7),row('up',7,{upgrade_level:1})]);
 assert.deepEqual(plan.moves,[{id:'a',bag_slot:6},{id:'b',bag_slot:6}]);
});
test('materials merge into one row with the total quantity',()=>{
 const material=extra=>({definition_id:'ore',definition:{slot:'materiał',stackable:true},...extra});
 assert.deepEqual(planRestack([row('a',183,material({quantity:'10'})),row('b',189,material({quantity:'2'}))]),{moves:[],merges:[{id:'a',quantity:'12',remove:['b']}]});
});
test('a thing in the wrong part moves to its own part, and stays put when that part is full',()=>{
 const ore=row('ore',3,{definition_id:'ore',definition:{slot:'materiał',stackable:true}});
 assert.deepEqual(planRestack([ore]).moves,[{id:'ore',bag_slot:180}]);
 const full=Array.from({length:180},(_,i)=>row('p'+i,i,{attributes:{n:i}}));
 assert.deepEqual(planRestack([...full,row('extra',200)]),{moves:[],merges:[]});
});
