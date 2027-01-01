import test from 'node:test';
import assert from 'node:assert/strict';
import {bareMerge,refusals,behindBy,prFiles,merge,review,parseArguments} from './merge-gate.mjs';

const head='1b1bcacfa1a2c62ec5618e351f37e6002ff3a4b8';
const note=(body,createdAt='2026-01-01T00:00:00Z',authorAssociation='OWNER')=>({body,createdAt,authorAssociation});
const pr=changes=>(({files,...rest})=>({files,changedFiles:files.length,...rest}))({state:'OPEN',isDraft:false,baseRefName:'Enginev3',mergeStateStatus:'CLEAN',behindBy:0,headRefOid:head,
 statusCheckRollup:['harness','test','schema'].map(name=>({name,status:'COMPLETED',conclusion:'SUCCESS'})),
 comments:[note('Niezależna ocena: 9/10\n\nHead `1b1bcacf`.')],reviews:[],files:[{path:'engine-v3/src/a.mjs'}],...changes});
const lines=files=>files.map(file=>JSON.stringify(file)+'\n').join('');

test('a pull request that meets every condition passes',()=>{
 assert.deepEqual(refusals(pr()),[]);
});

test('each unmet condition refuses the merge',()=>{
 const green=pr().statusCheckRollup;
 for(const [changes,expected] of [
  [{baseRefName:'main'},/Enginev3/],
  [{isDraft:true},/szkicem/],
  [{mergeStateStatus:'DIRTY'},/CLEAN/],
  // PR 108 was merged CLEAN and green while its head was two commits behind Enginev3.
  [{behindBy:2},/nie zawiera aktualnego Enginev3 \(brakuje commitów: 2\)/],
  [{behindBy:undefined},/nie wiadomo/],
  // `gh pr view` stopped at 100 of the 774 files of PR 184 and hid a changed test.
  [{changedFiles:774},/niepełna \(1 z 774\)/],
  [{statusCheckRollup:[...green,{name:'extra',status:'IN_PROGRESS',conclusion:''}]},/IN_PROGRESS/],
  [{statusCheckRollup:[...green,{name:'extra',status:'COMPLETED',conclusion:'FAILURE'}]},/FAILURE/],
  [{statusCheckRollup:green.slice(0,2)},/schema/],
  [{comments:[]},/Brak komentarza/],
  [{comments:[note('Niezależna ocena: 10/10 `1b1bcacf`',undefined,'NONE')]},/Brak komentarza/],
  // PR 90 was merged with its only score 5/10, given to an older commit.
  [{comments:[note('Niezależna ocena: 5/10\n\nOceniony commit: `26060d959d1e8278d22de12f46fd636df7c3c9ba`.')]},/5\/10[^]*nowe review/],
  [{comments:[note('Niezależna ocena: 9/10 `3aefbc00`')]},/nowe review/],
  [{comments:[note('Niezależna ocena: 9/10 `1b1bcacf`'),note('Niezależna ocena: 6/10 `1b1bcacf`','2026-01-02T00:00:00Z')]},/6\/10/]
 ])assert.match(refusals(pr(changes)).join('\n'),expected);
});

test('the gate counts what the head lacks, not what it adds',()=>{
 // GitHub compares base...head: behind_by is what the head lacks, ahead_by what it adds.
 const gh=(command,path)=>{
  assert.equal(command,'api');
  return JSON.stringify(path.endsWith('/compare/Enginev3...abc')?{behind_by:2,ahead_by:5}:{behind_by:5,ahead_by:2});
 };
 assert.equal(behindBy(gh,'abc'),2);
});

test('the files of a pull request come from every page',()=>{
 const files=Array.from({length:101},(_,i)=>({path:'a'+i,changeType:'MODIFIED'}));
 const gh=(...args)=>{
  assert.deepEqual(args.slice(0,3),['api','--paginate','repos/{owner}/{repo}/pulls/7/files']);
  return lines(files);
 };
 assert.deepEqual(prFiles(gh,'7'),files);
});

test('the hook refuses a bare merge, not text that mentions it',()=>{
 for(const command of ['gh pr merge 5 --merge','cd x && gh pr merge 5','gh -R o/r pr merge 5'])assert.ok(bareMerge(command),command);
 for(const command of ['gh pr view 5','git commit -m "no gh pr merge"','node engine-v3/tools/merge-gate.mjs 5'])assert.ok(!bareMerge(command),command);
});

test('the gate merges only when it is the one on Enginev3 and the head is up to date',t=>{
 t.mock.method(console,'log',()=>{});
 t.mock.method(console,'error',()=>{});
 const run=({latest='gate\r\n',behind=0,...changes}={})=>{
  const merged=[];
  const gh=(...args)=>{
   const path=args.at(-1);
   if(args[1]==='--paginate')return lines(pr(changes).files);
   if(args[0]==='api')return path.includes('/contents/')?latest:JSON.stringify({behind_by:behind});
   if(args[1]==='view')return JSON.stringify(pr(changes));
   merged.push(args);
   return '';
  };
  return {code:merge('5',gh,'gate\n'),merged};
 };
 assert.deepEqual(run(),{code:0,merged:[['pr','merge','5','--merge','--match-head-commit',head]]});
 // #121 was merged by a gate from a checkout that did not yet have the up-to-date condition.
 assert.deepEqual(run({latest:'gate with one more condition\n'}),{code:1,merged:[]});
 assert.deepEqual(run({behind:2}),{code:1,merged:[]});
 // merge() must ask for the score too, not only what a review needs.
 for(const comments of [[],[note('Niezależna ocena: 7/10 `1b1bcacf`')]])assert.deepEqual(run({comments}),{code:1,merged:[]});
});

test('only an exact command line reaches the merge or the review check',()=>{
 assert.deepEqual(parseArguments(['5']),{run:merge,number:'5'});
 assert.deepEqual(parseArguments(['--review','5']),{run:review,number:'5'});
 for(const args of [[],['5','--review'],['5','6'],['--review'],['--review','5','6'],['--dry-run','5'],['x']])
  assert.equal(parseArguments(args),undefined,args.join(' '));
});

test('a review starts only on an up-to-date head with finished green CI, and merges nothing',t=>{
 t.mock.method(console,'log',()=>{});
 t.mock.method(console,'error',()=>{});
 const run=({latest='gate',behind=0,...changes}={})=>{
  const gh=(...args)=>{
   if(args[1]==='--paginate')return lines(pr(changes).files);
   if(args[0]==='api')return args.at(-1).includes('/contents/')?latest:JSON.stringify({behind_by:behind});
   assert.equal(args[1],'view');
   return JSON.stringify(pr(changes));
  };
  return review('5',gh,'gate');
 };
 // No score yet: that is what the review is for.
 assert.equal(run({comments:[]}),0);
 const green=pr().statusCheckRollup;
 // #127 and #129 were scored on a head that the next merge made stale, then reviewed again from scratch.
 for(const changes of [
  {behind:1},
  {latest:'a newer gate'},
  {statusCheckRollup:[...green.slice(0,2),{name:'schema',status:'IN_PROGRESS',conclusion:''}]},
  {statusCheckRollup:green.slice(0,2)},
  {mergeStateStatus:'DIRTY'},
  {isDraft:true},
  {baseRefName:'main'}
 ])assert.equal(run(changes),1,JSON.stringify(changes));
});

test('a harness pull request is merged only when its score comment reports interrogate',()=>{
 // PR 191 changed a harness test and was merged on a score whose comment did not mention interrogate.
 const scored='Niezależna ocena: 9/10\n\n- Oceniany head: `1b1bcacf`\n- Zmiana dotyka testu harnessu, więc sprawdzona jako zmiana harnessu.';
 const changed=(path,changeType='MODIFIED',body=scored)=>refusals(pr({files:[{path,changeType}],comments:[note(body)],
  statusCheckRollup:pr().statusCheckRollup})).join('\n');
 for(const [path,changeType] of [['engine-v3/tools/harness.test.mjs'],['engine-v3/test/a.test.mjs','DELETED'],['engine-v3/test/a.test.mjs','RENAMED'],
  ['engine-v3/tools/merge-gate.mjs'],['engine-v3/eslint.config.mjs'],['.github/workflows/engine-v3.yml'],['.claude/skills/x/SKILL.md','ADDED'],
  ['AGENTS.md'],['CLAUDE.md'],['docs/adr/0099-x.md','ADDED'],['docs/agents/orchestration.md'],['engine-v3/tsconfig.check.json'],
  ['engine-v3/eslint-suppressions.json'],['engine-v3/typecheck-baseline.json'],['engine-v3/package.json']])
  assert.match(changed(path,changeType),/interrogate:/,path);
 // A test moved out of test/ no longer runs.
 assert.match(refusals(pr({files:[{path:'engine-v3/src/a.mjs',previous:'engine-v3/test/a.test.mjs',changeType:'RENAMED'}],comments:[note(scored)]})).join('\n'),/interrogate:/);
 for(const line of ['interrogate:','interrogate: <kto atakował i wynik>','interrogate: `<kto atakował i wynik>`','interrogate: nie uruchomiono','interrogate: pominięte','interrogate: brak','interrogate: brak czasu','interrogate: -'])
  assert.match(changed('AGENTS.md','MODIFIED',scored+'\r\n'+line+'\r\nKoniec.'),/interrogate:/,line);
 // A mention in prose is not the report.
 assert.match(changed('AGENTS.md','MODIFIED',scored+'\nNie uruchamiałem interrogate: brak czasu.'),/interrogate:/);
 for(const line of ['interrogate: dwóch atakujących, bez critical/high.','- `interrogate`: jeden atakujący, bez ustaleń.','Interrogate: z head 0a1b2c3, bez ustaleń.','**interrogate:** Opus, bez ustaleń.','- **interrogate**: Opus, bez ustaleń.','interrogate: brak critical/high, atakował Opus.'])
  assert.equal(changed('AGENTS.md','MODIFIED',scored+'\n'+line),'',line);
 // The game's code, a new test file and the journal do not make a harness pull request.
 for(const [path,changeType] of [['engine-v3/src/a.mjs'],['engine-v3/test/a.test.mjs','ADDED'],['engine-v3/tools/a.test.mjs','ADDED'],['dziennik/a.md','ADDED']])
  assert.equal(changed(path,changeType),'',path);
});
