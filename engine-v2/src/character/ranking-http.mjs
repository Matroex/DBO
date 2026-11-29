const metrics={exp:'c.experience',level:'c.level',bosses:"COALESCE(b.bosses,0)",pvpWins:"COALESCE(b.pvp_wins,0)",spirit:"COALESCE(s.level,1)"};
export async function characterRanking(pool,{category='exp',query='',page=1}={}){
 if(!Object.hasOwn(metrics,category)||typeof query!=='string'||query.length>64||!Number.isSafeInteger(page)||page<1||page>1000000)throw Error('invalid_request');
 const metric=metrics[category];
 const c=await pool.connect();
 try{
  await c.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  const {rows:[counts]}=await c.query("SELECT count(*)::text AS total,count(*) FILTER (WHERE strpos(lower(name),lower($1))>0 OR $1='')::text AS filtered FROM characters",[query]);
  const {rows}=await c.query(`WITH b AS (SELECT character_id,count(*) FILTER (WHERE mode='boss' AND outcome='win') AS bosses,count(*) FILTER (WHERE mode='pvp' AND outcome='win') AS pvp_wins FROM battle_records GROUP BY character_id), ranked AS (SELECT c.id,c.name,c.level,c.race_id,g.name AS guild_name,g.tag AS guild_tag,(${metric})::text AS value,row_number() OVER (ORDER BY ${metric} DESC,c.level DESC,lower(c.name),c.id)::text AS rank FROM characters c LEFT JOIN b ON b.character_id=c.id LEFT JOIN character_spirit_progress s ON s.character_id=c.id LEFT JOIN guild_members m ON m.character_id=c.id LEFT JOIN guilds g ON g.id=m.guild_id) SELECT * FROM ranked WHERE $1='' OR strpos(lower(name),lower($1))>0 ORDER BY rank::bigint LIMIT 20 OFFSET $2`,[query,(page-1)*20]);
  await c.query('COMMIT');return {category,page,pageSize:20,...counts,rows};
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
export function rankingHandler(auth,pool){
 return async(req,path)=>{
  if(path!=='/api/v1/community/ranking')return null;
  if(req.method!=='POST')return {status:405,headers:{Allow:'POST'},body:{error:'method_not_allowed'}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  if(!token||!await auth.authenticate(token))return {status:401,body:{error:'unauthorized'}};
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
