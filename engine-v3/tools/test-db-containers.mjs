// The throwaway PostgreSQL of test-db.mjs is labelled with the process that started it, so a later run can remove
// the ones left by a killed run without touching the database of a run that is still going.
import {hostname} from 'node:os';

export const label='dbo.test-db';
// Process ids mean something only on the machine and system that gave them (Windows and WSL do not share them).
export const here=hostname()+':'+process.platform;
export const owner=(pid=process.pid)=>here+':'+pid;

const alive=pid=>{try{process.kill(pid,0);return true;}catch(error){return error.code!=='ESRCH';}};

// lines: "<container id> <owner label>". Unknown or foreign owners are kept.
export const abandoned=(lines,running=alive)=>lines.flatMap(line=>{
 const [id,mark='']=line.split(' ');
 const pid=mark.startsWith(here+':')?Number(mark.slice(here.length+1)):0;
 return pid>0&&!running(pid)?[id]:[];
});
