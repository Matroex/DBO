import {rebirthBonuses} from '../character/rebirth-counters.mjs';
import {loadOwnedTechniques} from '../character/technique-catalog.mjs';
import {dropLockedTechniques,readCombatLayout,saveCombatLayout,validateCombatLayout} from './combat-layout.mjs';
const pattern=/^\/api\/v1\/characters\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/combat-layout\/(story|pvp)$/i;
const reply=(status,body)=>({status,body});
async function read(req){
 if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))throw Error('invalid_request');
 const chunks=[];let size=0;
 for await(const chunk of req){size+=chunk.length;if(size>8192)throw Error('invalid_request');chunks.push(chunk);}
 const x=JSON.parse(Buffer.concat(chunks).toString('utf8'));
 if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).length!==1||!Object.hasOwn(x,'moves'))throw Error('invalid_request');
 return validateCombatLayout(x.moves);
}
export function combatLayoutHandler(auth,pool){
 return async(req,path)=>{
  const m=pattern.exec(path);if(!m)return null;
  if(!['GET','POST'].includes(req.method))return {...reply(405,{error:'method_not_allowed'}),headers:{Allow:'GET, POST'}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;
  if(!account)return reply(401,{error:'unauthorized'});
  let moves;if(req.method==='POST')try{moves=await read(req);}catch{return reply(400,{error:'invalid_request'});}
  const c=await pool.connect();
  try{
   await c.query('BEGIN');
   const id=m[1],mode=m[2].toLowerCase();
   const owner=await c.query('SELECT id FROM characters WHERE id=$1 AND account_id=$2 FOR UPDATE',[id,account.id]);
   if(!owner.rowCount){await c.query('ROLLBACK');return reply(404,{error:'character_missing'});}
   const rev=(await c.query("SELECT id FROM content_revisions WHERE status='published'")).rows[0]?.id;
   if(!rev)throw Error('content_revision_missing');
   if(req.method==='POST'){
    moves=await saveCombatLayout(c,id,rev,mode,moves);
   }else moves=await readCombatLayout(c,id,mode);
   const techniques=await loadOwnedTechniques(c,id,rev,{all:mode==='pvp'});
   const skills=(await c.query("SELECT skill_id,level FROM character_skills WHERE character_id=$1 AND skill_id IN ('ogluszenie','bron','uderzenie','krwawe') AND level BETWEEN 1 AND 10 ORDER BY skill_id",[id])).rows.map(r=>({id:r.skill_id,rank:r.level}));
   // [T-009] Umiejętności kupionych węzłów drzewka.
   const reborn=await rebirthBonuses(c,id,rev),tree=Object.entries({zap:'kiZap',drain:'kiDrain',overload:'kiOverload',wave:'endWave',regen:'endRegen',charge:'endCharge',crush:'strCrush',daze:'strDaze',rage:'strRage',strike:'spdStrike',confuse:'spdConfuse',perfect:'spdPerfect',mirror:'intMirror',stance:'intStance',paralyze:'intParalyze'}).flatMap(([skill,effect])=>reborn[effect]?[{id:skill}]:[]);
   await c.query('COMMIT');return reply(200,{mode,moves:dropLockedTechniques(moves,techniques),techniques,skills,tree});
  }catch(e){
   await c.query('ROLLBACK');
   if(['technique_locked','skill_locked'].includes(e.message))return reply(409,{error:e.message});
   if(['invalid_combat_layout','invalid_combat_mode'].includes(e.message))return reply(400,{error:e.message});
   throw e;
  }finally{c.release();}
 };
}
