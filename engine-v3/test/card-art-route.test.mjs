import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {existsSync,mkdirSync,rmSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {makeServer} from '../src/server.mjs';

const dir=fileURLToPath(new URL('../../assets/cards/',import.meta.url));
// Grafik kart nie ma w repo: test dokłada brakujące pliki i sprząta tylko swoje.
const files=['zz-route-test.webp','zz-route-test.png','zz-route-test.json','manifest.json'];

async function statuses(enabled){
 const pool={query:async sql=>({rows:sql.includes("status='published'")?[{id:'cards-'+enabled}]
  :sql.startsWith('SELECT status')?[{status:'published'}]:[{definition_id:'card_rules',data:{enabled}}]})};
 const server=makeServer({pool,adminEditors:true}).listen(0,'127.0.0.1');await once(server,'listening');
 try{
  const root='http://127.0.0.1:'+server.address().port,result={};
  for(const path of [...files.map(name=>'/engine-art/cards/'+name),'/world-editor-art/cards/zz-route-test.webp'])
   result[path.replace('zz-route-test','x')]=(await fetch(root+path)).status;
  return result;
 }finally{await new Promise(resolve=>server.close(resolve));}
}

test('card art exists for the browser only while the card system is enabled',async()=>{
 const hadDir=existsSync(dir);mkdirSync(dir,{recursive:true});
 const made=files.filter(name=>!existsSync(dir+name));
 for(const name of made)writeFileSync(dir+name,'{}');
 try{
  assert.deepEqual(await statuses(true),{'/engine-art/cards/x.webp':200,'/engine-art/cards/manifest.json':200,
   '/engine-art/cards/x.png':404,'/engine-art/cards/x.json':404,'/world-editor-art/cards/x.webp':404});
  assert.deepEqual([...new Set(Object.values(await statuses(false)))],[404]);
 }finally{
  if(hadDir)for(const name of made)rmSync(dir+name);
  else rmSync(dir,{recursive:true});
 }
});
