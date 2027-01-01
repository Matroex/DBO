// The only way an agent merges a pull request: node engine-v3/tools/merge-gate.mjs <number>
// Checks the conditions from docs/agents/orchestration.md that a script can see and merges exactly the checked commit.
// With --review it only asks whether a review may start: the reviewer runs it first and merges nothing.
// With --hook it is the PreToolUse hook (.claude/settings.json) that refuses a bare `gh pr merge`.
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

// Only at the start of a command, so a message that quotes it passes. shortcut: `gh api` can still merge.
export const bareMerge=command=>/(^|[;&|\n(])\s*gh(\.exe)?(\s+(-R|--repo)\s+\S+)?\s+pr\s+merge\b/.test(command);

// Which runs must exist, by the path filters of the workflows: a run that has not started yet is not green.
const expectedChecks=paths=>[
 'harness',
 ...paths.some(path=>/^engine-v3\/|\.md$|^\.github\/workflows\/engine-v3\.yml$/.test(path))?['test']:[],
 ...paths.some(path=>/^engine-v3\/|^\.github\/workflows\/engine-v3-db\.yml$/.test(path))?['schema']:[]
];

// A harness pull request (docs/agents/orchestration.md, „Bez powtórek”). New test files alone do not make one.
const harnessPath=/^(AGENTS|CLAUDE|GLOSSARY)\.md$|^docs\/(adr|agents)\/|^\.claude\/|^\.github\/workflows\/|^engine-v3\/(tools\/|(eslint\.config\.mjs|eslint-suppressions\.json|typecheck-baseline\.json|package\.json)$|tsconfig)/;
// `previous` is the old name of a renamed file: a test moved out of test/ still counts.
export const isHarness=files=>files.some(({path,previous,changeType})=>
 !(changeType==='ADDED'&&path.endsWith('.test.mjs'))&&
 [path,previous].some(name=>name&&(harnessPath.test(name)||changeType!=='ADDED'&&name.startsWith('engine-v3/test/'))));

// A line that reports a run: not the unfilled `<...>` template and not „nie uruchomiono”.
const interrogateReport=/^[ \t]*(?:[-*][ \t]+)?[*`]*interrogate[*`]*:[*`]*[ \t]*(?![*`]*(?:<|nie urucho|nie urucha|pominię|n\/a|brak czasu|(?:brak|-+)\.?[ \t\r]*$))[^ \t\r\n*`]/im;

// What must hold before a review starts: a score given without it goes stale and the PR is reviewed twice (#127, #129).
export function unready(pr){
 const problems=[];
 // A file the gate does not see could be a changed test or rule.
 if(pr.files.length!==pr.changedFiles)problems.push('Lista plików jest niepełna ('+pr.files.length+' z '+pr.changedFiles+').');
 if(pr.state!=='OPEN'||pr.isDraft)problems.push('PR nie jest otwarty albo jest szkicem.');
 if(pr.baseRefName!=='Enginev3')problems.push('Baza to '+pr.baseRefName+', a nie Enginev3.');
 if(pr.mergeStateStatus!=='CLEAN')problems.push('mergeStateStatus: '+pr.mergeStateStatus+', potrzeba CLEAN.');
 // Enginev3 is not protected, so CLEAN does not mean up to date: CI may have run without what was merged since.
 if(pr.behindBy!==0)problems.push('Gałąź nie zawiera aktualnego Enginev3 (brakuje commitów: '+(pr.behindBy??'nie wiadomo')+'). Dociągnij bazę, potem nowe CI i nowa ocena.');
 const runs=pr.statusCheckRollup;
 for(const run of runs)if(!['SUCCESS','SKIPPED','NEUTRAL'].includes(run.conclusion||run.state))
  problems.push('Check '+(run.name||run.context)+': '+(run.conclusion||run.status||run.state)+'.');
 for(const name of expectedChecks(pr.files.map(file=>file.path)))
  if(!runs.some(run=>run.name===name))problems.push('Brak przebiegu „'+name+'”.');
 return problems;
}

export function refusals(pr){
 const problems=unready(pr);
 // The repository is public: only the owner's or a collaborator's comment counts.
 const scores=[...pr.comments,...pr.reviews]
  .filter(note=>['OWNER','MEMBER','COLLABORATOR'].includes(note.authorAssociation)&&/Niezależna ocena:\s*\d+\/10/.test(note.body))
  .sort((a,b)=>(a.createdAt||a.submittedAt).localeCompare(b.createdAt||b.submittedAt));
 const last=scores.at(-1)?.body;
 if(!last)problems.push('Brak komentarza „Niezależna ocena: X/10”.');
 else{
  const score=Number(last.match(/Niezależna ocena:\s*(\d+)\/10/)[1]);
  if(score<8||score>10)problems.push('Ostatnia niezależna ocena to '+score+'/10, potrzeba co najmniej 8.');
  if(!(last.match(/\b[0-9a-f]{7,40}\b/g)??[]).some(sha=>pr.headRefOid.startsWith(sha)))
   problems.push('Ostatnia ocena nie dotyczy obecnego head '+pr.headRefOid.slice(0,8)+': potrzebne nowe review.');
  // PR 191 was merged without it. The script sees only the report, not whether the review ran.
  if(isHarness(pr.files)&&!interrogateReport.test(last))
   problems.push('PR harnessu: komentarz z ostatnią oceną potrzebuje linii „interrogate: <kto atakował i wynik>”.');
 }
 return problems;
}

// How many commits of Enginev3 the head lacks.
export const behindBy=(gh,head)=>JSON.parse(gh('api','repos/{owner}/{repo}/compare/Enginev3...'+head)).behind_by;

// `gh pr view` lists at most 100 files (PR 184 had 774), so they come from the paged endpoint, which stops at 3000.
export const prFiles=(gh,number)=>gh('api','--paginate','repos/{owner}/{repo}/pulls/'+number+'/files','--jq',
 '.[]|{path:.filename,previous:.previous_filename,changeType:(.status|ascii_upcase)}')
 .split('\n').filter(Boolean).map(line=>JSON.parse(line));

// A checkout that was not updated runs an older gate, without the conditions added since (#121 was merged that way).
export const staleGate=(gh,source)=>{
 const latest=gh('api','-H','Accept: application/vnd.github.raw','repos/{owner}/{repo}/contents/engine-v3/tools/merge-gate.mjs?ref=Enginev3');
 return latest.replaceAll('\r','')!==source.replaceAll('\r','');
};

// The pull request as GitHub sees it now, or nothing when `problemsOf` refuses it.
function checked(number,gh,source,refused,problemsOf){
 if(staleGate(gh,source)){
  console.error(refused+number+': ta bramka różni się od tej na Enginev3. Uruchom ją z aktualnego worktree (git fetch, git worktree add <katalog> origin/Enginev3).');
  return;
 }
 const pr=JSON.parse(gh('pr','view',number,'--json',
  'state,isDraft,baseRefName,mergeStateStatus,headRefOid,statusCheckRollup,comments,reviews,changedFiles'));
 pr.files=prFiles(gh,number);
 // Asked last, right before the merge. shortcut: another merge in these seconds passes, so merge one at a time.
 pr.behindBy=behindBy(gh,pr.headRefOid);
 const problems=problemsOf(pr);
 if(problems.length){console.error(refused+number+':\n'+problems.join('\n'));return;}
 return pr;
}

export function review(number,gh,source){
 const pr=checked(number,gh,source,'Nie zaczynaj recenzji PR ',unready);
 if(!pr)return 1;
 console.log('PR '+number+' gotowy do recenzji ('+pr.headRefOid.slice(0,8)+').');
 return 0;
}

export function merge(number,gh,source){
 const pr=checked(number,gh,source,'Nie scalam PR ',refusals);
 if(!pr)return 1;
 gh('pr','merge',number,'--merge','--match-head-commit',pr.headRefOid);
 console.log('Scalony PR '+number+' ('+pr.headRefOid.slice(0,8)+').');
 return 0;
}

// Anything but these two shapes is refused: `<number> --review` must not fall through to the merge.
export function parseArguments(args){
 const reviewing=args[0]==='--review',rest=reviewing?args.slice(1):args;
 if(rest.length===1&&/^\d+$/.test(rest[0]))return {run:reviewing?review:merge,number:rest[0]};
}

async function main(args){
 if(args[0]==='--hook'){
  let input='';
  for await(const chunk of process.stdin)input+=chunk;
  if(!bareMerge(JSON.parse(input).tool_input?.command??''))return 0;
  console.error('Nie scalaj przez `gh pr merge`. Użyj: node engine-v3/tools/merge-gate.mjs <numer PR>');
  return 2;
 }
 const parsed=parseArguments(args);
 if(!parsed){console.error('Usage: node engine-v3/tools/merge-gate.mjs [--review] <PR number>');return 1;}
 const gh=(...args)=>execFileSync('gh',args,{encoding:'utf8',maxBuffer:1<<26});
 return parsed.run(parsed.number,gh,readFileSync(new URL(import.meta.url),'utf8'));
}

if(import.meta.url===pathToFileURL(process.argv[1]).href)process.exitCode=await main(process.argv.slice(2));
