// Every code pull request teaches the harness something: node engine-v3/tools/harness-gate.mjs origin/Enginev3
// It reads commits, not the working tree. Why it looks like this: docs/adr/0002-harness-rosnie-z-kazda-zmiana.md
import {execFileSync} from 'node:child_process';

const harness=[
 /^AGENTS\.md$/, /^GLOSSARY\.md$/, /^docs\/(adr|agents)\//, /^\.claude\/(skills\/|settings\.json$)/, /^\.github\/workflows\//,
 /^engine-v3\/(test|tools)\/.+\.(test|integration)\.mjs$/, /^engine-v3\/test\/.+\.sql$/,
 /^engine-v3\/tools\/(harness-gate|check-syntax|typecheck|query-rule|own-key-rule|test-db|test-db-containers|db-per-file|db-tests|merge-gate|lint-hook|audit-storage)\.mjs$/,
 /^engine-v3\/(eslint\.config\.mjs|tsconfig[^/]*\.json)$/
];
// A change of only these files needs no entry.
const noCode=/\.(md|png|jpe?g|webp|gif|svg|avif|ico|mp3|ogg|wav|m4a|mp4|webm|woff2?|ttf|otf)$/i;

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
// --no-renames shows a moved file as new, so ask git separately which paths are only moved.
const paths=(...args)=>git('diff','--name-only','-z',...args).split('\0').filter(Boolean);
for(const path of paths('-M100%','--diff-filter=R',base+'...HEAD'))substantive.delete(path);

const problems=[];
// Everything from the first entry down is frozen; only the rules above it may change.
const entriesOf=ref=>{
 const text=git('show',ref+':DZIENNIK.md').replace(/\r\n/g,'\n');
 return text.slice(text.search(/^## (?!Zasady)/m));
};
const archive=changed.get('DZIENNIK.md');
if(archive==='D'||archive==='M'&&entriesOf(git('merge-base',base,'HEAD').trim())!==entriesOf('HEAD'))
 problems.push('DZIENNIK.md jest zamknięty. Nowy wpis i dopiski daj do własnego pliku dziennik/RRRR-MM-DD-<gałąź>.md.');

if([...changed.keys()].some(path=>!noCode.test(path))){
 // With rename detection a moved old entry is not a new one.
 const entries=paths('-M','--diff-filter=A',base+'...HEAD','--',':(top)dziennik').filter(path=>path.endsWith('.md'));
 if(!entries.length)problems.push('Brakuje wpisu: dodaj plik dziennik/RRRR-MM-DD-<gałąź>.md z liniami „Harness:” i „Nauka:” (wzór w AGENTS.md).');
 for(const entry of entries){
  const text=git('show','HEAD:'+entry);
  const line=name=>text.match(new RegExp('^'+name+':[ \\t]*(.*)$','m'))?.[1].trim()??'';
  const listed=line('Harness').replaceAll('`','').split(',').map(path=>path.trim()).filter(Boolean);
  if(!listed.length)problems.push(entry+': brak linii „Harness: <plik>, <plik>”.');
  for(const path of listed){
   if(!harness.some(pattern=>pattern.test(path)))problems.push(entry+': '+path+' nie jest częścią harnessu (lista w engine-v3/tools/harness-gate.mjs).');
   else if(changed.get(path)==='D')problems.push(entry+': '+path+' jest w tym PR skasowany, a usunięcie zabezpieczenia niczego nie uczy.');
   else if(!substantive.has(path))problems.push(entry+': '+path+' nie ma w tym PR zmiany innej niż białe znaki.');
  }
  if(line('Nauka').split(/\s+/).filter(Boolean).length<6)problems.push(entry+': „Nauka:” to co najmniej jedno zdanie (6 słów).');
 }
}

if(problems.length){console.error(problems.join('\n'));process.exit(1);}
console.log('Harness: OK');
