import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
import {mkdirSync,mkdtempSync,renameSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';

const gate=fileURLToPath(new URL('harness-gate.mjs',import.meta.url));

test('the gate fails a code change that taught the harness nothing',t=>{
 const root=mkdtempSync(join(tmpdir(),'gate-'));
 t.after(()=>rmSync(root,{recursive:true,force:true}));
 const git=(...args)=>execFileSync('git',['-c','user.name=t','-c','user.email=t@t.invalid','-c','core.autocrlf=false','-c','commit.gpgsign=false',...args],{cwd:root,stdio:'pipe'});
 const write=(path,text)=>{mkdirSync(dirname(join(root,path)),{recursive:true});writeFileSync(join(root,path),text);};
 git('init','-q','-b','base');
 const archive='# Log\n\n## Zasady\n\n1. rule\n\n## old\n\n- done\n';
 write('AGENTS.md','rules\n');write('DZIENNIK.md',archive);
 write('dziennik/old.md','# old\nHarness: AGENTS.md\nNauka: stary wpis o czymś zupełnie innym niż dziś.\n');
 write('engine-v3/test/old.test.mjs','old guard\n');
 git('add','-A');git('commit','-qm','base');

 const run=(name,files,before=()=>{})=>{
  git('checkout','-qb',name,'base');
  before();
  for(const [path,text] of Object.entries(files))write(path,text);
  git('add','-A');git('commit','-qm',name);
  const {status,stderr}=spawnSync(process.execPath,[gate,'base'],{cwd:root,encoding:'utf8'});
  return status?stderr:'';
 };
 const entry=(harness,lesson='Stare żądanie nie może już nadpisać nowego katalogu.')=>({'dziennik/a.md':`# a\r\nHarness: ${harness}\r\nNauka: ${lesson}\r\n`});
 const code={'engine-v3/src/a.mjs':'1\n'};
 const guard={'engine-v3/test/a.test.mjs':'2\n'};

 assert.match(run('no-entry',{...code,...guard}),/Brakuje wpisu/);
 assert.match(run('diary-only',{...code,'DZIENNIK.md':archive.replace('## old','## new\n\n## old')}),/zamknięty[\s\S]*Brakuje wpisu/);
 assert.match(run('diary-note',{'DZIENNIK.md':archive+'- more\n'}),/zamknięty/);
 assert.equal(run('diary-rules',{'DZIENNIK.md':archive.replace('1. rule','1. closed')}),'');
 const taught={'AGENTS.md':'rules\nmore\n'};
 const move=(from,to)=>()=>renameSync(join(root,from),join(root,to));
 assert.match(run('deleted-guard',{...code,...entry('engine-v3/test/old.test.mjs')},()=>rmSync(join(root,'engine-v3/test/old.test.mjs'))),/skasowany/);
 assert.match(run('moved-guard',{...code,...entry('engine-v3/test/new.test.mjs')},move('engine-v3/test/old.test.mjs','engine-v3/test/new.test.mjs')),/nie ma w tym PR/);
 assert.match(run('moved-entry',{...code,...taught},move('dziennik/old.md','dziennik/new.md')),/Brakuje wpisu/);
 assert.equal(run('assets-only',Object.fromEntries(['svg','mp3','woff2'].map(type=>['engine-v3/public/a.'+type,'x\n']))),'');
 assert.equal(run('config',{...code,'.claude/settings.json':'{}\n','docs/agents/a.md':'x\n',...entry('.claude/settings.json, docs/agents/a.md')}),'');
 assert.match(run('empty',{...code,...guard,...entry('','')}),/brak linii[\s\S]*co najmniej/);
 assert.match(run('not-harness',{...code,...entry('engine-v3/src/a.mjs')}),/nie jest częścią harnessu/);
 assert.match(run('untouched',{...code,...entry('AGENTS.md')}),/nie ma w tym PR/);
 assert.match(run('whitespace',{...code,'AGENTS.md':'rules  \n\n',...entry('AGENTS.md')}),/nie ma w tym PR/);
 assert.match(run('short',{...code,...guard,...entry('engine-v3/test/a.test.mjs','poprawka')}),/co najmniej/);
 assert.equal(run('good',{...code,...guard,...entry('`engine-v3/test/a.test.mjs`, AGENTS.md'),'AGENTS.md':'rules\nmore\n'}),'');
 assert.equal(run('docs-only',{'docs/note.md':'x\n'}),'');
});
