const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../js/world-data.js'),'utf8');
const legacy={version:1,maps:[],quests:[]};
const valid={version:1,maps:[{id:'forest'}],quests:[{id:'journey'}]};
function load({preview,status=200,body=JSON.stringify(valid),protocol='https:'}={}){
 const window={DBI_GM_WORLD_DATA:legacy};
 let requests=0;
 class XHR{open(){requests++}send(){this.status=status;this.responseText=body}}
 vm.runInNewContext(source,{window,document:{getElementById:()=>preview===undefined?null:{textContent:preview}},location:{protocol},XMLHttpRequest:XHR,console:{error(){}}});
 return {window,requests};
}
const plain=x=>JSON.parse(JSON.stringify(x));
test('valid publication replaces legacy data',()=>{
 const {window,requests}=load();
 assert.deepEqual(plain(window.DBI_GM_WORLD_DATA),valid);
 assert.equal(requests,1);
});
test('missing publication or file protocol retains legacy data',()=>{
 for(const options of [{status:404},{protocol:'file:'}]){
  const {window}=load(options);
  assert.equal(window.DBI_GM_WORLD_DATA,legacy);
  assert.equal(window.DBI_GM_WORLD_LOAD_ERROR,undefined);
 }
});
test('invalid publications cannot replace legacy data',()=>{
 for(const body of ['{','null',JSON.stringify({...valid,version:2}),JSON.stringify({...valid,maps:[null]}),JSON.stringify({...valid,quests:[{id:'x'},{id:'x'}]})]){
  const {window}=load({body});
  assert.equal(window.DBI_GM_WORLD_DATA,legacy);
  assert.ok(window.DBI_GM_WORLD_LOAD_ERROR);
 }
});
test('preview uses same validation without network requests',()=>{
 const good=load({preview:JSON.stringify(valid)});
 assert.equal(good.requests,0);
 assert.equal(good.window.DBI_GM_PREVIEW,true);
 const bad=load({preview:'{}'});
 assert.equal(bad.requests,0);
 assert.equal(bad.window.DBI_GM_WORLD_DATA,legacy);
 assert.equal(bad.window.DBI_GM_PREVIEW,undefined);
});
