import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
import {mkdirSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs';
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
 write('AGENTS.md','rules\n');write('DZIENNIK.md','# Log\n\n## old\n');
 git('add','-A');git('commit','-qm','base');

 const run=(name,files)=>{
  git('checkout','-qb',name,'base');
  for(const [path,text] of Object.entries(files))write(path,text);
  git('add','-A');git('commit','-qm',name);
  const {status,stderr}=spawnSync(process.execPath,[gate,'base'],{cwd:root,encoding:'utf8'});
  return status?stderr:'';
 };
 const entry=(harness,lesson='Stare żądanie nie może już nadpisać nowego katalogu.')=>({'dziennik/a.md':`# a\r\nHarness: ${harness}\r\nNauka: ${lesson}\r\n`});
 const code={'engine-v3/src/a.mjs':'1\n'};
 const guard={'engine-v3/test/a.test.mjs':'2\n'};

 assert.match(run('no-entry',{...code,...guard}),/Brakuje wpisu/);
 assert.match(run('diary-only',{...code,'DZIENNIK.md':'# Log\n\n## new\n\n## old\n'}),/zamknięty[\s\S]*Brakuje wpisu/);
 assert.match(run('empty',{...code,...guard,...entry('','')}),/brak linii[\s\S]*co najmniej/);
 assert.match(run('not-harness',{...code,...entry('engine-v3/src/a.mjs')}),/nie jest częścią harnessu/);
 assert.match(run('untouched',{...code,...entry('AGENTS.md')}),/nie ma w tym PR/);
 assert.match(run('whitespace',{...code,'AGENTS.md':'rules  \n\n',...entry('AGENTS.md')}),/nie ma w tym PR/);
 assert.match(run('short',{...code,...guard,...entry('engine-v3/test/a.test.mjs','poprawka')}),/co najmniej/);
 assert.equal(run('good',{...code,...guard,...entry('`engine-v3/test/a.test.mjs`, AGENTS.md'),'AGENTS.md':'rules\nmore\n'}),'');
 assert.equal(run('docs-only',{'docs/note.md':'x\n'}),'');
});
