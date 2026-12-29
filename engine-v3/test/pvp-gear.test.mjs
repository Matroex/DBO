import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gearMaterials} from '../dist/domain/pvp-gear.js';
import {jewelryCost} from '../dist/domain/pvp-jewelry.js';
test('48 race pieces share 200 ingredients evenly, unique per slot and per recipe',()=>{
 const recipes=new Set(),counts=new Map(),slots=new Map();
 const source=readFileSync(new URL('../migrations/133_materials_medal_art.sql',import.meta.url),'utf8');
 for(const [id,a] of Object.entries(gearMaterials).filter(([id])=>/^pvp-(saiyan|ziemianin)-/.test(id))){
  const slot=id.split('-').at(-1);
  if(!slots.has(slot))slots.set(slot,new Set());
  assert.equal(new Set(a.map(x=>x.replace(/-plus$/,''))).size,11);
  for(const m of a){
   assert.ok(source.includes("('"+m.replace(/-plus$/,'')+"',"));
   slots.get(slot).add(m);counts.set(m,(counts.get(m)||0)+1);
  }
  for(let n=1;n<=12;n++){
   const cost=jewelryCost(id,n);
   assert.equal(cost[0].count,[3,4,5,6,10,10,15,20,25,26,27,28][n-1]);
   const ids=n<5?[]:n<9?a.slice(2*n-10,2*n-8):a.slice(8);
   assert.deepEqual(cost.slice(1),ids.map(id=>({id,count:[1,1,2,3,1,2,3,4][n-5]})));
   if(n>=5&&n<=9)recipes.add(ids.sort().join());
  }
 }
 assert.equal(recipes.size,240);assert.equal(counts.size,200);
 for(const count of counts.values())assert.ok(count===2||count===3);
 for(const ids of slots.values())assert.equal(ids.size,132);
});

test('72 racial pieces of Namekians, Majins and Frost Demons each have their own list of existing materials',()=>{
 const own=new Set(),existing=new Set(),lists=new Set();
 for(const id of Object.keys(gearMaterials))(/^pvp-(saiyan|ziemianin)-/.test(id)?existing:own).add(id);
 const known=new Set([...existing].flatMap(id=>gearMaterials[id]));
 const ids=['nameczanin','majin','demon-mrozu'].flatMap(r=>[1,100,200,300,400,500].flatMap(l=>['zbroja','rekawice','pas','opaska'].map(s=>'pvp-'+r+'-'+l+'-'+s)));
 assert.deepEqual([...own].sort(),ids.sort());
 for(const id of ids){
  const a=gearMaterials[id];
  assert.equal(new Set(a.map(x=>x.replace(/-plus$/,''))).size,11);
  assert.ok(a.every(m=>known.has(m)),id);
  lists.add([...a].sort().join());
  assert.equal(jewelryCost(id,9).length,4);
 }
 assert.equal(lists.size,72);
});
