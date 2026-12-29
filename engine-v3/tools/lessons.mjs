// What earlier pull requests learned about the files you are about to change:
// node engine-v3/tools/lessons.mjs <path>...   (paths from the repository root or from engine-v3/)
// Reads the "Nauka:" lines of dziennik/ entries, found through the merge that brought each of them.
import {execFileSync} from 'node:child_process';
import {isAbsolute,relative,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

export function lessons(wanted,cwd,limit=8,from=cwd){
 const git=(...args)=>execFileSync('git',['-c','core.quotepath=off',...args],{cwd,encoding:'utf8',maxBuffer:1<<28});
 // "./x", "..", "." and absolute paths are read from where the caller stands; other paths are taken as written.
 const parts=wanted.map(given=>{
  let path=given.replaceAll('\\','/');
  if(isAbsolute(path)||/^\.\.?(\/|$)/.test(path)){
   path=relative(cwd,resolve(from,path)).replaceAll('\\','/');
   if(path==='..'||path.startsWith('../'))throw Error(given+' is outside the repository');
  }
  return path.replace(/\/$/,'');
 });
 const under=(path,part)=>part===''||path===part||path.startsWith(part+'/');
 // Only the main branch: on a task branch, taking Enginev3 in would look like one huge pull request.
 const ref=['origin/Enginev3','Enginev3'].find(name=>git('for-each-ref','refs/remotes/'+name,'refs/heads/'+name).trim())??'HEAD';
 const entries=new Set(git('ls-tree','-r','--name-only',ref,'--','dziennik').split('\n'));
 // One record per merge into the first-parent line: the files the whole pull request changed.
 const log=git('log',ref,'--first-parent','--diff-merges=first-parent','--name-status','--no-renames','--format=%x01');
 const found=[],read=new Set();
 for(const record of log.split('\x01').slice(1)){
  const files=record.split('\n').filter(Boolean).map(row=>row.split('\t')[1]);
  if(!files.some(path=>parts.some(part=>under(path,part)||under(path,part?'engine-v3/'+part:''))))continue;
  for(const entry of files){
   if(!/^dziennik\/.+\.md$/.test(entry)||!entries.has(entry)||read.has(entry))continue;
   read.add(entry);
   // As it reads today, so that a later correction reaches the next task.
   for(const [,lesson] of git('show',ref+':'+entry).matchAll(/^Nauka:[ \t]*(\S.*)$/gm))found.push({entry,lesson:lesson.trim()});
  }
  if(found.length>=limit)break;
 }
 return found.slice(0,limit);
}

if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const wanted=process.argv.slice(2);
 if(!wanted.length){console.error('Usage: node engine-v3/tools/lessons.mjs <path>...');process.exit(1);}
 const root=execFileSync('git',['rev-parse','--show-toplevel'],{encoding:'utf8'}).trim();
 const found=lessons(wanted,root,8,process.cwd());
 for(const {entry,lesson} of found)console.log('- '+lesson+' ('+entry+')');
 if(!found.length)console.log('Brak wcześniejszych lekcji dla tych plików.');
}
