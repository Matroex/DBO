import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync,readFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';

test('relative links in tracked markdown resolve',()=>{
 const root=fileURLToPath(new URL('../../',import.meta.url));
 const files=execFileSync('git',['ls-files','-z','*.md'],{cwd:root,encoding:'utf8'}).split('\0')
  .filter(file=>file&&file!=='DZIENNIK.md'&&!file.startsWith('archiwum/'));
 const broken=files.flatMap(file=>{
  const text=readFileSync(join(root,file),'utf8').replace(/```[\s\S]*?```|`[^`\n]*`/g,'');
  return [...text.matchAll(/\]\(<?([^)>\s]+)|^\[[^\]]+\]:\s*<?([^>\s]+)/gm)]
   .map(match=>match[1]??match[2])
   .filter(link=>!/^([a-z][a-z0-9+.-]*:|#)/i.test(link))
   .filter(link=>{const path=decodeURI(link.split('#')[0]);return !existsSync(join(root,path.startsWith('/')?'':dirname(file),path));})
   .map(link=>file+' -> '+link);
 });
 assert.deepEqual(broken,[]);
});
