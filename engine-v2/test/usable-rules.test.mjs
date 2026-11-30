import test from 'node:test';
import assert from 'node:assert/strict';
import {legacyUsableRules,validateUsableRules,usableReferenceIssues,loadUsableRules} from '../src/content/usable-rules.mjs';
import {auditStudioContent} from '../src/content/studio-audit.mjs';
test('defaults preserve original fixed rewards and support new containers',()=>{
 const d=legacyUsableRules();assert.deepEqual(d.containers['senzu-bean-bag'].map(r=>r.quantity),[600,100,50,50]);assert.equal(d.shop.price,1);
 d.containers['turniej-skrzynka-mala']=[{itemId:'senzu-bean-bag',quantity:2}];d.shop.price=3;
 assert.deepEqual(validateUsableRules(d),d);
});
test('invalid rewards, duplicate entries, cycles and invalid prices fail closed',()=>{
 for(const mutate of [
 d=>d.shop.price=0,d=>d.containers['senzu-bean-bag'][0].quantity=0,d=>d.containers['senzu-bean-bag'].push(d.containers['senzu-bean-bag'][0]),
 d=>d.containers['senzu-bean-bag']=[{itemId:'quest-starter-gift',quantity:1}],d=>d.containers['zen-bean-red']=[{itemId:'senzu-bean-bag',quantity:1}]
 ]){const d=legacyUsableRules();mutate(d);assert.throws(()=>validateUsableRules(d),/invalid_content_definition/);}
});
test('catalog audit blocks missing rewards and invalid sources',()=>{
 const rules={containers:{box:[{itemId:'missing',quantity:1}]},shop:{enabled:false,price:1}};
 const item={slot:'bron',qualityIds:['common']};
 assert.deepEqual(usableReferenceIssues(rules,new Map([['box',item]])).map(x=>x.code),['invalid_container_source','missing_container_reward']);
 const audit=auditStudioContent([{kind:'combat_rules',id:'usable_items',data:rules}],[]);
 assert.equal(audit.ok,false);assert.ok(audit.issues.some(x=>x.code==='missing_container_reward'));
});
test('pinned catalog is read and validated, old revisions use original values',async()=>{
 const data=legacyUsableRules();data.shop.price=5;
 const c={query:async(sql,args)=>{assert.match(sql,/r.id=\$1/);assert.deepEqual(args,['rev']);return {rows:[{data}]};}};
 assert.equal((await loadUsableRules(c,'rev')).shop.price,5);
 assert.equal((await loadUsableRules({query:async()=>({rows:[]})})).shop.price,1);
});
