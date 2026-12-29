// The only way an agent merges a pull request: node engine-v3/tools/merge-gate.mjs <number>
// Checks the conditions from docs/agents/orchestration.md that a script can see and merges exactly the checked commit.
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

export function refusals(pr){
 const problems=[];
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
 }
 return problems;
}

// How many commits of Enginev3 the head lacks.
export const behindBy=(gh,head)=>JSON.parse(gh('api','repos/{owner}/{repo}/compare/Enginev3...'+head)).behind_by;

// A checkout that was not updated runs an older gate, without the conditions added since (#121 was merged that way).
export const staleGate=(gh,source)=>{
 const latest=gh('api','-H','Accept: application/vnd.github.raw','repos/{owner}/{repo}/contents/engine-v3/tools/merge-gate.mjs?ref=Enginev3');
 return latest.replaceAll('\r','')!==source.replaceAll('\r','');
};

export function merge(number,gh,source){
 if(staleGate(gh,source)){
  console.error('Nie scalam PR '+number+': ta bramka różni się od tej na Enginev3. Uruchom ją z aktualnego worktree (git fetch, git worktree add <katalog> origin/Enginev3).');
  return 1;
 }
 const pr=JSON.parse(gh('pr','view',number,'--json',
  'state,isDraft,baseRefName,mergeStateStatus,headRefOid,statusCheckRollup,comments,reviews,files'));
 // Asked last, right before the merge. shortcut: another merge in these seconds passes, so merge one at a time.
 pr.behindBy=behindBy(gh,pr.headRefOid);
 const problems=refusals(pr);
 if(problems.length){console.error('Nie scalam PR '+number+':\n'+problems.join('\n'));return 1;}
 gh('pr','merge',number,'--merge','--match-head-commit',pr.headRefOid);
 console.log('Scalony PR '+number+' ('+pr.headRefOid.slice(0,8)+').');
 return 0;
}

async function main(argument){
 if(argument==='--hook'){
  let input='';
  for await(const chunk of process.stdin)input+=chunk;
  if(!bareMerge(JSON.parse(input).tool_input?.command??''))return 0;
  console.error('Nie scalaj przez `gh pr merge`. Użyj: node engine-v3/tools/merge-gate.mjs <numer PR>');
  return 2;
 }
 if(!/^\d+$/.test(argument??'')){console.error('Usage: node engine-v3/tools/merge-gate.mjs <PR number>');return 1;}
 const gh=(...args)=>execFileSync('gh',args,{encoding:'utf8',maxBuffer:1<<26});
 return merge(argument,gh,readFileSync(new URL(import.meta.url),'utf8'));
}

if(import.meta.url===pathToFileURL(process.argv[1]).href)process.exitCode=await main(process.argv[2]);
