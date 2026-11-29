import {passiveSkillBonuses} from '../battle/passive-skills.mjs';
const pattern=/^\/api\/v1\/characters\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/skills$/i;
export function skillsHandler(auth,pool){
 return async(req,path)=>{
  const id=pattern.exec(path)?.[1];if(!id)return null;
  if(req.method!=='GET')return {status:405,headers:{Allow:'GET'},body:{error:'method_not_allowed'}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;
  if(!account)return {status:401,body:{error:'unauthorized'}};
  const {rows}=await pool.query('SELECT c.id,s.skill_id,s.level FROM characters c LEFT JOIN character_skills s ON s.character_id=c.id WHERE c.id=$1 AND c.account_id=$2 ORDER BY s.skill_id',[id,account.id]);
  if(!rows.length)return {status:404,body:{error:'not_found'}};
  const ranks=Object.fromEntries(rows.filter(r=>r.skill_id!==null).map(r=>[r.skill_id,r.level]));
  return {status:200,body:{ranks,bonuses:passiveSkillBonuses(ranks)}};
 };
}
