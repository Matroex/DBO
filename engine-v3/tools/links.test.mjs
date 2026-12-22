import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync,readFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';

// Code is not a link: fences only count at the start of a line, so stray backticks in prose hide nothing.
const withoutCode=text=>text.replace(/\r\n/g,'\n')
 .replace(/^ {0,3}(`{3,}|~{3,})[^\n]*\n[\s\S]*?^ {0,3}\1[`~]*[ \t]*$/gm,'')
 .replace(/(`+)[^\n]*?\1/g,'');

// Inline and reference links plus HTML href/src; a target may be <with spaces> or contain (parentheses).
export function localLinks(markdown){
 const pattern=/\]\(\s*(?:<([^>\n]+)>|((?:[^()\s]|\([^()\s]*\))+))|^ {0,3}\[[^^\]][^\]]*\]:\s*(?:<([^>\n]+)>|(\S+))|\b(?:href|src)="([^"]+)"/gm;
 return [...withoutCode(markdown).matchAll(pattern)]
  .map(match=>match.slice(1).find(Boolean))
  .filter(link=>!/^([a-z][a-z0-9+.-]*:|#)/i.test(link));
}
const decoded=path=>{try{return decodeURI(path);}catch{return path;}};

test('link extraction ignores code and reads every link form',()=>{
 assert.deepEqual(localLinks('[a](a_(1).md) [b](<b c.md>) <img src="d.png"> 100% `[x](no.md)`\n~~~\n[y](no.md)\n~~~\nprose ``` here\n[e](e.md)\nand ``` there\n[f]: f.md\n[^1]: Source note\n[g](https://x.invalid)'),
  ['a_(1).md','b c.md','d.png','e.md','f.md']);
 assert.equal(decoded('100%.md'),'100%.md');
});

test('relative links in tracked markdown resolve',()=>{
 const root=fileURLToPath(new URL('../../',import.meta.url));
 const files=execFileSync('git',['ls-files','-z','*.md'],{cwd:root,encoding:'utf8'}).split('\0')
  .filter(file=>file&&file!=='DZIENNIK.md'&&!file.startsWith('archiwum/'));
 const broken=files.flatMap(file=>localLinks(readFileSync(join(root,file),'utf8'))
  .filter(link=>{const path=decoded(link.split('#')[0]);return !existsSync(join(root,path.startsWith('/')?'':dirname(file),path));})
  .map(link=>file+' -> '+link));
 assert.deepEqual(broken,[]);
});
