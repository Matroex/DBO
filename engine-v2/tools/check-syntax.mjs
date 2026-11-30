import {readdir} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {join,relative} from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url));
async function walk(dir){
 const files=[];
 for(const entry of await readdir(dir,{withFileTypes:true})){
  const path=join(dir,entry.name);
  if(entry.isDirectory())files.push(...await walk(path));
  else if(entry.isFile()&&/\.(mjs|cjs|js)$/.test(entry.name))files.push(path);
 }
 return files;
}
const files=(await Promise.all(['src','public','tools','test'].map(dir=>walk(join(root,dir))))).flat().sort();
let failed=0;
for(const file of files){
 const result=spawnSync(process.execPath,['--check',file],{encoding:'utf8'});
 if(result.status!==0){
  failed++;
  console.error(relative(root,file)+'\n'+(result.stderr||result.error?.message||'Syntax check failed'));
 }
}
console.log('Syntax: '+(files.length-failed)+'/'+files.length+' files passed');
if(failed)process.exitCode=1;
