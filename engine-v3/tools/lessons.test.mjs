import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdirSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {lessons} from './lessons.mjs';

test('the next task gets the lessons of the pull requests that changed the same files, newest first',t=>{
 const cwd=mkdtempSync(join(tmpdir(),'lessons-'));
 t.after(()=>rmSync(cwd,{recursive:true,force:true}));
 const git=(...args)=>execFileSync('git',['-c','user.name=t','-c','user.email=t@example.com','-c','commit.gpgsign=false',...args],{cwd,encoding:'utf8'});
 const commit=(path,text)=>{mkdirSync(dirname(join(cwd,path)),{recursive:true});writeFileSync(join(cwd,path),text);git('add','-A');git('commit','-qm',path);};
 // The code and its entry arrive in different commits of one branch, as in a real pull request.
 const pullRequest=(name,file,lesson)=>{
  git('switch','-qc',name);
  commit(file,name);
  commit('dziennik/2026-01-01-'+name+'.md','# x\nNauka: '+lesson+'\n');
  git('switch','-q','Enginev3');
  git('merge','-q','--no-ff',name,'-m','merge '+name);
 };
 git('init','-q','-b','Enginev3');
 commit('README.md','x');
 pullRequest('first','engine-v3/src/battle/a.mjs','starsza lekcja o walce');
 pullRequest('other','engine-v3/src/cards/b.mjs','lekcja o kartach');
 pullRequest('second','engine-v3/src/battle/c.mjs','nowsza lekcja o walce');

 const of=path=>lessons([path],cwd).map(found=>found.lesson);
 assert.deepEqual(of('engine-v3/src/battle'),['nowsza lekcja o walce','starsza lekcja o walce']);
 assert.deepEqual(of('src/cards/b.mjs'),['lekcja o kartach']);
 assert.deepEqual(of('engine-v3/src/batt'),[]);
 // The same place written other ways, from the root and from inside engine-v3/.
 const cards=['lekcja o kartach'];
 for(const path of ['./engine-v3/src/cards','.\\engine-v3\\src\\cards\\b.mjs',join(cwd,'engine-v3/src/cards/b.mjs')])assert.deepEqual(of(path),cards,path);
 assert.deepEqual(lessons(['./cards'],cwd,8,join(cwd,'engine-v3/src')).map(found=>found.lesson),cards);
 assert.equal(of('.').length,3);
 assert.throws(()=>of('..'),/outside the repository/);

 // A task branch that took Enginev3 in: that merge is not a pull request.
 git('switch','-qc','task','first');
 git('merge','-q','--no-ff','Enginev3','-m','sync');
 assert.deepEqual(of('src/cards'),cards);
 git('switch','-q','Enginev3');

 // Every "Nauka:" line counts, and so does a later correction of the entry.
 git('switch','-qc','fix');
 commit('dziennik/2026-01-01-other.md','# x\nNauka: karty po poprawce\n\nNauka: druga lekcja o kartach\n');
 git('switch','-q','Enginev3');
 git('merge','-q','--no-ff','fix','-m','merge fix');
 assert.deepEqual(of('src/cards'),['karty po poprawce','druga lekcja o kartach']);
});
