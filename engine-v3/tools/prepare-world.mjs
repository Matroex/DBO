import pg from 'pg';
import {databaseReady} from '../src/readiness.mjs';
import {createWorldRuntime} from '../src/battle/world-runtime.mjs';
import {WorldEditorRepository} from '../src/battle/world-editor-repository.mjs';
import {WorldEditorPublication} from '../src/battle/world-editor-publication.mjs';
import {auditWorldDependencies} from '../src/battle/world-publication-audit.mjs';
const [action='review',login]=process.argv.slice(2);
if(!['review','prepare'].includes(action)||action==='prepare'&&!login||!process.env.DATABASE_URL&&!process.env.PGHOST)throw Error('Usage: node tools/prepare-world.mjs review | prepare ADMIN_LOGIN (configured database required)');
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
try{
 if(!await databaseReady(pool))throw Error('Apply migrations first');
 const runtime=await createWorldRuntime(pool),editor=new WorldEditorRepository(pool),pub=new WorldEditorPublication(pool);
 let draft=await editor.current(),candidate=await pub.current(),active=await pub.active();
 let snapshot=draft?.snapshot??candidate?.snapshot??await runtime.initialSnapshot();
 if(action==='prepare'){
  if(draft||candidate||active)throw Error('Existing world found: use editor; no automatic overwrite');
  const prepared=await pub.prepareInitial({snapshot,login});
  draft=prepared.draft;candidate=prepared.candidate;snapshot=draft.snapshot;
  console.log(JSON.stringify({candidate:candidate.id,revisionId:draft.id,approved:false,message:'Review and approve in world editor. Nothing activated.'}));
 }
 const result=await auditWorldDependencies(pool,snapshot,{checkConnectivity:true});
 console.log(JSON.stringify({draft:draft?.id??null,candidate:candidate?.id??null,active:active?.id??null,approved:active?.approved_map_ids??[],geometry:result.maps,issues:result.issues,story:result.story,connectivity:result.connectivity},null,2));
}catch(e){console.error(e.message);process.exitCode=1;}finally{await pool.end();}
