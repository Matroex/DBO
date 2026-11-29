const uuid='[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';
const pathPattern=new RegExp('^/api/v1/characters/('+uuid+')/world-battle$','i');
const reply=(status,body)=>({status,body});
export function publicWorldStatus(row){
 if(!row)return null;
 const s=row.state;
 return {id:row.id,encounterId:row.encounter_id,status:row.status,version:String(row.version),
  started:s.started,processedThrough:s.processedThrough,outcome:s.outcome??null,kills:s.kills,
  hero:{hp:s.hero.hp,ki:s.hero.ki,maxHp:s.hero.maxHp,maxKi:s.hero.maxKi},
  enemies:s.enemies.map(e=>({id:e.id,slot:e.slot??null,hp:e.hp,maxHp:e.max,...(typeof e.name==='string'?{name:e.name}:{}),...(Number.isSafeInteger(e.level)?{level:e.level}:{})})),
  earnedXp:s.earnedXp??'0',earnedGold:s.earnedGold??'0',lootClaimed:s.lootClaimed===true,pendingLoot:s.status==='finished'?(s.pendingLoot??[]).map((x,index)=>({index,definitionId:x.definitionId,qualityId:x.qualityId,quantity:x.quantity})):[]};
}
export function worldStatusHandler(auth,pool){
 return async(req,path)=>{
  const characterId=pathPattern.exec(path)?.[1];
  if(!characterId)return null;
  if(req.method!=='GET')return {...reply(405,{error:'method_not_allowed'}),headers:{Allow:'GET'}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;
  if(!account)return reply(401,{error:'unauthorized'});
  // One statement ensures ownership and battle selection use the same database snapshot.
  const {rows:[row]}=await pool.query("SELECT b.id,b.encounter_id,b.status,b.version,b.state FROM characters c LEFT JOIN LATERAL (SELECT id,encounter_id,status,version,state FROM active_world_battles WHERE character_id=c.id ORDER BY (status='running') DESC, (status='finished' AND state->'lootClaimed' IS DISTINCT FROM 'true'::jsonb AND CASE WHEN jsonb_typeof(state->'pendingLoot')='array' THEN jsonb_array_length(state->'pendingLoot')>0 ELSE false END) DESC,created_at DESC,id DESC LIMIT 1) b ON true WHERE c.id=$1 AND c.account_id=$2",[characterId,account.id]);
  if(!row)return reply(404,{error:'not_found'});
  return reply(200,{battle:publicWorldStatus(row.id?row:null)});
 };
}
