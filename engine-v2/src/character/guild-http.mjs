import {guildBonuses} from './guild-bonuses.mjs';
const pattern=/^\/api\/v1\/characters\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/guild(?:\/(members|planet))?$/i;
export function guildHandler(auth,pool){
 return async(req,path)=>{
  const match=pattern.exec(path);if(!match)return null;
  const [,id,resource]=match;
  if(req.method!=='GET')return {status:405,headers:{Allow:'GET'},body:{error:'method_not_allowed'}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;
  if(!account)return {status:401,body:{error:'unauthorized'}};
  const {rows:[row]}=await pool.query('SELECT c.id,m.guild_id,g.name AS guild_name,g.level,g.buildings,(SELECT count(*)::text FROM guild_members gm WHERE gm.guild_id=m.guild_id) AS member_count FROM characters c LEFT JOIN guild_members m ON m.character_id=c.id LEFT JOIN guilds g ON g.id=m.guild_id WHERE c.id=$1 AND c.account_id=$2',[id,account.id]);
  if(!row)return {status:404,body:{error:'not_found'}};
  if(resource?.toLowerCase()==='planet'){
   if(!row.guild_id)return {status:200,body:{planet:null}};
   const buildings=Object.fromEntries(['pantry','spirit','arena','training','education','smith','beds','wars','command'].map(key=>[key,Math.max(0,Math.min(key==='wars'?5:50,Math.trunc(Number(row.buildings?.[key])||0)))]));
   return {status:200,body:{planet:{buildings}}};
  }
  if(resource){
   if(!row.guild_id)return {status:200,body:{members:[]}};
   const {rows:members}=await pool.query('SELECT c.id,c.name,c.level,c.race_id FROM guild_members m JOIN characters c ON c.id=m.character_id WHERE m.guild_id=$1 AND EXISTS (SELECT 1 FROM guild_members own JOIN characters owner ON owner.id=own.character_id WHERE own.guild_id=m.guild_id AND owner.id=$2 AND owner.account_id=$3) ORDER BY c.level DESC,c.name,c.id',[row.guild_id,id,account.id]);
   return {status:200,body:{members}};
  }
  return {status:200,body:{guild:row.guild_id?{id:row.guild_id,name:row.guild_name,level:row.level,memberCount:row.member_count,bonuses:guildBonuses(row.level,row.buildings)}:null}};
 };
}
