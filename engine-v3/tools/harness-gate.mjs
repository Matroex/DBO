// Every code pull request teaches the harness something: node engine-v3/tools/harness-gate.mjs origin/Enginev3
// It reads commits, not the working tree. Why it looks like this: docs/adr/0001-harness-rosnie-z-kazda-zmiana.md
import {execFileSync} from 'node:child_process';

const harness=[
 /^AGENTS\.md$/, /^GLOSSARY\.md$/, /^docs\/adr\//, /^\.claude\/skills\//, /^\.github\/workflows\//,
 /^engine-v3\/(test|tools)\/.+\.(test|integration)\.mjs$/, /^engine-v3\/test\/.+\.sql$/,
 /^engine-v3\/tools\/(harness-gate|check-syntax|typecheck|query-rule|test-db|lint-hook|audit-storage)\.mjs$/,
 /^engine-v3\/(eslint\.config\.mjs|tsconfig[^/]*\.json)$/
];
// A change of only these files needs no entry.
const noCode=/\.(md|png|jpe?g|webp|gif)$/i;

const base=process.argv[2];
if(!base){console.error('Usage: node engine-v3/tools/harness-gate.mjs <base ref>');process.exit(1);}
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:1<<28});
const diff=(...args)=>git('diff','--no-renames',base+'...HEAD',...args);

const fields=diff('--name-status','-z').split('\0').filter(Boolean);
const changed=new Map();
for(let i=0;i<fields.length;i+=2)changed.set(fields[i+1],fields[i]);
// Whitespace-only edits show as 0 added and 0 removed, so they do not count.
const substantive=new Set(diff('-w','--ignore-blank-lines','--numstat','-z').split('\0').filter(Boolean)
 .map(line=>line.split('\t')).filter(([added,removed])=>added!=='0'||removed!=='0').map(row=>row[2]));

const problems=[];
if(/^\+## /m.test(diff('-U0','--',':(top)DZIENNIK.md')))
 problems.push('DZIENNIK.md jest zamknięty. Przenieś nowy wpis do własnego pliku dziennik/RRRR-MM-DD-<gałąź>.md.');

if([...changed.keys()].some(path=>!noCode.test(path))){
 const entries=[...changed].filter(([path,status])=>status==='A'&&/^dziennik\/.+\.md$/.test(path)).map(([path])=>path);
 if(!entries.length)problems.push('Brakuje wpisu: dodaj plik dziennik/RRRR-MM-DD-<gałąź>.md z liniami „Harness:” i „Nauka:” (wzór w AGENTS.md).');
 for(const entry of entries){
  const text=git('show','HEAD:'+entry);
  const line=name=>text.match(new RegExp('^'+name+':[ \\t]*(.*)$','m'))?.[1].trim()??'';
  const paths=line('Harness').replaceAll('`','').split(',').map(path=>path.trim()).filter(Boolean);
  if(!paths.length)problems.push(entry+': brak linii „Harness: <plik>, <plik>”.');
  for(const path of paths){
   if(!harness.some(pattern=>pattern.test(path)))problems.push(entry+': '+path+' nie jest częścią harnessu (lista w engine-v3/tools/harness-gate.mjs).');
   else if(!substantive.has(path))problems.push(entry+': '+path+' nie ma w tym PR zmiany innej niż białe znaki.');
  }
  if(line('Nauka').split(/\s+/).filter(Boolean).length<6)problems.push(entry+': „Nauka:” to co najmniej jedno zdanie (6 słów).');
 }
}

if(problems.length){console.error(problems.join('\n'));process.exit(1);}
console.log('Harness: OK');
