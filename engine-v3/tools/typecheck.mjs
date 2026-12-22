// Type ratchet: a file may not gain type errors. After fixing some: npm run typecheck -- --update
import {readFileSync,writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root=new URL('../',import.meta.url);
const baselineUrl=new URL('typecheck-baseline.json',root);

export function countByFile(output){
 const counts={};
 for(const line of output.split('\n')){
  const match=/^(?:(.+?)\(\d+,\d+\): )?error TS\d+/.exec(line);
  if(match)counts[match[1]??'(config)']=(counts[match[1]??'(config)']??0)+1;
 }
 return counts;
}
// Parse errors (TS1xxx, TS8xxx) stop tsc from checking any types, so no baseline may absorb them.
export const syntaxErrors=output=>output.split('\n').filter(line=>/(^|: )error TS[18]\d{3}:/.test(line));
export const regressions=(counts,baseline)=>Object.keys(counts).filter(file=>counts[file]>(baseline[file]??0)).sort();

if(process.argv[1]===fileURLToPath(import.meta.url)){
 const tsc=fileURLToPath(new URL('node_modules/typescript/bin/tsc',root));
 const run=spawnSync(process.execPath,[tsc,'-p','tsconfig.check.json','--pretty','false'],{cwd:fileURLToPath(root),encoding:'utf8',maxBuffer:64*1024*1024});
 const counts=countByFile(run.stdout??'');
 // tsc failing without a diagnostic means it did not check anything.
 if(run.status!==0&&!Object.keys(counts).length){console.error(run.stderr||run.stdout||run.error);process.exit(1);}
 const broken=syntaxErrors(run.stdout??'');
 if(broken.length){console.error(broken.join('\n'));process.exit(1);}
 const total=Object.values(counts).reduce((a,b)=>a+b,0);
 if(process.argv.includes('--update')){
  writeFileSync(baselineUrl,JSON.stringify(Object.fromEntries(Object.entries(counts).sort()),null,1)+'\n');
  console.log('Type baseline written: '+total+' errors');
 }else{
  const baseline=JSON.parse(readFileSync(baselineUrl,'utf8'));
  const worse=regressions(counts,baseline);
  for(const file of worse){
   console.error(file+': '+counts[file]+' type errors, baseline '+(baseline[file]??0));
   console.error(run.stdout.split('\n').filter(line=>line.startsWith(file+'(')).join('\n'));
  }
  if(worse.length)process.exit(1);
  console.log('Types: no new errors ('+total+' old)');
 }
}
