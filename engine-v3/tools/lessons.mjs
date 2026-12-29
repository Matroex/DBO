// What earlier pull requests learned about the files you are about to change:
// node engine-v3/tools/lessons.mjs <path>...   (paths from the repository root or from engine-v3/)
// Reads the "Nauka:" lines of dziennik/ entries, found through the merge that brought each of them.
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

export function lessons(wanted,cwd,limit=8){
 const git=(...args)=>execFileSync('git',['-c','core.quotepath=off',...args],{cwd,encoding:'utf8',maxBuffer:1<<28});
 // One record per merge into the first-parent line: the files the whole pull request changed.
 const log=git('log','--first-parent','--diff-merges=first-parent','--name-status','--no-renames','--format=%x01%H');
 const found=[];
 for(const record of log.split('\x01').slice(1)){
  const [commit,...rows]=record.trim().split('\n').filter(Boolean);
  const files=rows.map(row=>row.split('\t'));
  if(!files.some(([,path])=>wanted.some(part=>path===part||path.startsWith(part.replace(/\/?$/,'/'))||path==='engine-v3/'+part||path.startsWith('engine-v3/'+part.replace(/\/?$/,'/')))))continue;
  for(const [status,entry] of files){
   if(status!=='A'||!/^dziennik\/.+\.md$/.test(entry))continue;
   const lesson=git('show',commit+':'+entry).match(/^Nauka:[ \t]*(.+)$/m)?.[1].trim();
   if(lesson)found.push({entry,lesson});
  }
  if(found.length>=limit)break;
 }
 return found.slice(0,limit);
}

if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const wanted=process.argv.slice(2).map(path=>path.replaceAll('\\','/'));
 if(!wanted.length){console.error('Usage: node engine-v3/tools/lessons.mjs <path>...');process.exit(1);}
 const root=execFileSync('git',['rev-parse','--show-toplevel'],{encoding:'utf8'}).trim();
 const found=lessons(wanted,root);
 for(const {entry,lesson} of found)console.log('- '+lesson+' ('+entry+')');
 if(!found.length)console.log('Brak wcześniejszych lekcji dla tych plików.');
}
