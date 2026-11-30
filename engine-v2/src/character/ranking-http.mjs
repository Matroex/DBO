const metrics={exp:'c.experience',level:'c.level',bosses:"COALESCE(b.bosses,0)",pvpWins:"COALESCE(b.pvp_wins,0)",spirit:"COALESCE(s.level,1)",battlePoints:"COALESCE(bp.value,0)",fame:"COALESCE(fm.value,500)",tournaments:"COALESCE(tw.value,0)",dragonBalls:"COALESCE(db.value,0)",medals:"COALESCE(md.value,0)",achievements:"COALESCE(ac.value,0)"};
export async function characterRanking(pool,{category='exp',query='',page=1}={}){
 if(!Object.hasOwn(metrics,category)||typeof query!=='string'||query.length>64||!Number.isSafeInteger(page)||page<1||page>1000000)throw Error('invalid_request');
 const metric=metrics[category];
 const c=await pool.connect();
 try{
  await c.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  const {rows:[counts]}=await c.query("SELECT count(*)::text AS total,count(*) FILTER (WHERE strpos(lower(name),lower($1))>0 OR $1='')::text AS filtered FROM characters",[query]);
  const {rows}=await c.query(`WITH b AS (SELECT character_id,count(*) FILTER (WHERE mode='boss' AND outcome='win') AS bosses,count(*) FILTER (WHERE mode='pvp' AND outcome='win') AS pvp_wins FROM battle_records GROUP BY character_id), ranked AS (SELECT c.id,c.name,c.level,c.race_id,g.name AS guild_name,g.tag AS guild_tag,(${metric})::text AS value,row_number() OVER (ORDER BY ${metric} DESC,c.level DESC,lower(c.name),c.id)::text AS rank FROM characters c LEFT JOIN b ON b.character_id=c.id LEFT JOIN character_dashboard_metrics bp ON bp.character_id=c.id AND bp.metric='battlePoints' LEFT JOIN character_dashboard_metrics fm ON fm.character_id=c.id AND fm.metric='fame' LEFT JOIN character_dashboard_metrics tw ON tw.character_id=c.id AND tw.metric='tournaments' LEFT JOIN character_dashboard_metrics db ON db.character_id=c.id AND db.metric='dragonBalls' LEFT JOIN character_dashboard_metrics md ON md.character_id=c.id AND md.metric='medals' LEFT JOIN character_dashboard_metrics ac ON ac.character_id=c.id AND ac.metric='achievements' LEFT JOIN character_spirit_progress s ON s.character_id=c.id LEFT JOIN guild_members m ON m.character_id=c.id LEFT JOIN guilds g ON g.id=m.guild_id) SELECT * FROM ranked WHERE $1='' OR strpos(lower(name),lower($1))>0 ORDER BY rank::bigint LIMIT 20 OFFSET $2`,[query,(page-1)*20]);
  await c.query('COMMIT');return {category,page,pageSize:20,...counts,rows};
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
export async function publicCharacterProfile(pool,id){
 if(typeof id!=='string'||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id))throw Error('invalid_request');
 const {rows:[profile]}=await pool.query("SELECT c.id,c.name,c.race_id,c.level,c.experience::text,g.name AS guild_name,g.tag AS guild_tag,COALESCE(s.level,1) AS spirit_level,(SELECT count(*)::text FROM battle_records b WHERE b.character_id=c.id AND b.mode='boss' AND b.outcome='win') AS boss_wins,(SELECT count(*)::text FROM battle_records b WHERE b.character_id=c.id AND b.mode='pvp' AND b.outcome='win') AS pvp_wins FROM characters c LEFT JOIN guild_members m ON m.character_id=c.id LEFT JOIN guilds g ON g.id=m.guild_id LEFT JOIN character_spirit_progress s ON s.character_id=c.id WHERE c.id=$1",[id]);
 if(!profile)throw Error('not_found');
 return {profile};
}
export function rankingHandler(auth,pool){
 return async(req,path)=>{
  const profileMatch=/^\/api\/v1\/community\/profile\/([0-9a-f-]{36})$/i.exec(path);
  if(path!=='/api/v1/community/ranking'&&!profileMatch)return null;
  const method=profileMatch?'GET':'POST';
  if(req.method!==method)return {status:405,headers:{Allow:method},body:{error:'method_not_allowed'}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  if(!token||!await auth.authenticate(token))return {status:401,body:{error:'unauthorized'}};
  if(profileMatch){try{return {status:200,body:await publicCharacterProfile(pool,profileMatch[1])};}catch(e){if(e.message==='not_found')return {status:404,body:{error:e.message}};if(e.message==='invalid_request')return {status:400,body:{error:e.message}};throw e;}}
  let input;
  try{
   if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))throw Error();
   const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>4096)throw Error();chunks.push(chunk);}
   input=JSON.parse(Buffer.concat(chunks).toString('utf8'));
   if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!['category','query','page'].includes(k)))throw Error();
  }catch{return {status:400,body:{error:'invalid_request'}};}
  try{return {status:200,body:await characterRanking(pool,input)};}catch(e){if(e.message==='invalid_request')return {status:400,body:{error:e.message}};throw e;}
 };
}
