import {settleSpiritJob} from './spirit-session.mjs';
import {loadPlayerSnapshot} from '../battle/player-snapshot.mjs';
import {restoreVitals} from './current-vitals.mjs';
const pattern=/^\/api\/v1\/characters\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/combat-stats$/i;
const reply=(status,body)=>({status,body});
export function combatStatsHandler(auth,pool,{loadSnapshot=loadPlayerSnapshot,restore=restoreVitals}={}){
 return async(req,path)=>{
  const id=pattern.exec(path)?.[1];if(!id)return null;
  if(req.method!=='GET')return {...reply(405,{error:'method_not_allowed'}),headers:{Allow:'GET'}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;if(!account)return reply(401,{error:'unauthorized'});
  const c=await pool.connect();
  try{
   await c.query('BEGIN');
   const own=await c.query('SELECT id FROM characters WHERE id=$1 AND account_id=$2 FOR UPDATE',[id,account.id]);
   if(!own.rowCount){await c.query('ROLLBACK');return reply(404,{error:'not_found'});}
   await settleSpiritJob(c,id);
   const {rows:[revision]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
   if(!revision)throw Error('missing_content');
   const p=await loadSnapshot(c,id,revision.id);
   const vitals={hp:p.maxHp,ki:p.maxKi,maxHp:p.maxHp,maxKi:p.maxKi};
   await restore(c,id,vitals);
   await c.query('COMMIT');
   return reply(200,{attributes:p.attributes,attack:p.attack,armor:p.armor,vitals,bonuses:p.bonuses??{}});
  }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 };
}
