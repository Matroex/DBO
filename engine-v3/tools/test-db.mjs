// Run database tests on a throwaway PostgreSQL: npm run test:db -- test/fishing-db.integration.mjs
import {execFileSync,spawnSync} from 'node:child_process';
import {setTimeout as sleep} from 'node:timers/promises';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const files=process.argv.slice(2);
if(!files.length){console.error('Usage: npm run test:db -- test/<name>-db.integration.mjs [...]');process.exit(1);}
const docker=(...args)=>execFileSync('docker',args,{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
const node=(args,env)=>spawnSync(process.execPath,args,{cwd:root,env,stdio:'inherit'}).status??1;

// Port 0 lets Docker pick a free one, so parallel worktrees do not collide.
const id=docker('run','-d','--rm','-e','POSTGRES_PASSWORD=test','-p','127.0.0.1:0:5432','postgres:17');
const remove=()=>docker('rm','-f','-v',id);
// A signal would otherwise end the script before finally and leave the container running.
for(const signal of ['SIGINT','SIGTERM','SIGHUP'])process.once(signal,()=>{remove();process.exit(130);});
let status;
try{
 const port=docker('port',id,'5432').split(':').pop();
 // Over TCP: the socket answers already during the image's init, before the server restarts.
 for(let attempt=0;;attempt++){
  try{docker('exec',id,'pg_isready','-h','127.0.0.1','-q');break;}
  catch(error){if(attempt>60)throw error;await sleep(500);}
 }
 const env={...process.env,DATABASE_URL:`postgresql://postgres:test@127.0.0.1:${port}/postgres`};
 status=node(['tools/migrate.mjs'],env)||node(['--test',...files],env);
}finally{remove();}
process.exit(status);
