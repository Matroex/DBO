import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const server=readFileSync(new URL('../src/server.mjs',import.meta.url),'utf8');
const served=new Map([...server.matchAll(/\['(\/[^']*)',\['([^']+)','text\/javascript/g)].map(m=>[m[1],m[2]]));
test('everything the creator and mark screens import is served to the browser',()=>{
 const queue=['/content-studio.mjs','/mark-form.mjs','/mark-panel.mjs','/marks.mjs','/mark-rules.mjs'];
 for(const url of queue){
  assert.ok(served.has(url),url+' is not served');
  const code=readFileSync(new URL(served.get(url),new URL('../public/',import.meta.url)),'utf8');
  for(const [,spec] of code.matchAll(/^(?:import|export)\s[^'"\n]*?from\s*['"](\.[^'"]+)['"]/gm)){
   const next=new URL(spec,'http://x'+url).pathname;
   if(!queue.includes(next))queue.push(next);
  }
 }
});
