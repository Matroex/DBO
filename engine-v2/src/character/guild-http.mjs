import {guildBonuses} from './guild-bonuses.mjs';
const pattern=/^\/api\/v1\/characters\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/guild$/i;
export function guildHandler(auth,pool){
 return async(req,path)=>{
  const id=pattern.exec(path)?.[1];if(!id)return null;
  if(req.method!=='GET')return {status:405,headers:{Allow:'GET'},body:{error:'method_not_allowed'}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;
  if(!account)return {status:401,body:{error:'unauthorized'}};
  const {rows:[row]}=await pool.query('SELECT c.id,m.guild_id,g.level,g.buildings,(SELECT count(*)::text FROM guild_members gm WHERE gm.guild_id=m.guild_id) AS member_count FROM characters c LEFT JOIN guild_members m ON m.character_id=c.id LEFT JOIN guilds g ON g.id=m.guild_id WHERE c.id=$1 AND c.account_id=$2',[id,account.id]);
  if(!row)return {status:404,body:{error:'not_found'}};
  return {status:200,body:{guild:row.guild_id?{id:row.guild_id,level:row.level,memberCount:row.member_count,bonuses:guildBonuses(row.level,row.buildings)}:null}};
 };
}
