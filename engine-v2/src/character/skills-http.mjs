import {skillTree,spendSkill,validateSkillRules,legacySkillRules} from './skill-tree.mjs';
import {passiveSkillBonuses,legacyPassiveRules} from '../battle/passive-skills.mjs';
const pattern=/^\/api\/v1\/characters\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/skills$/i;
export function skillsHandler(auth,pool){
 return async(req,path)=>{
  const id=pattern.exec(path)?.[1];if(!id)return null;
  if(!['GET','POST'].includes(req.method))return {status:405,headers:{Allow:'GET, POST'},body:{error:'method_not_allowed'}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;
  if(!account)return {status:401,body:{error:'unauthorized'}};
  if(req.method==='POST'){
   let x;try{
    if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))throw Error();
    let size=0;const chunks=[];for await(const chunk of req){size+=chunk.length;if(size>1024)throw Error();chunks.push(chunk);}
    x=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if(!x||Object.keys(x).length!==2||typeof x.skillId!=='string'||!Number.isSafeInteger(x.expectedRank)||x.expectedRank<0||x.expectedRank>9)throw Error();
   }catch{return {status:400,body:{error:'invalid_request'}};}
   try{const result=await spendSkill(pool,account.id,id,x.skillId,x.expectedRank);return {status:200,body:{...result,bonuses:passiveSkillBonuses(result.ranks,(await pool.query("SELECT d.data FROM content_revisions r JOIN content_definitions d ON d.revision_id=r.id WHERE r.status='published' AND d.kind='combat_rules' AND d.definition_id='passive_skills'")).rows[0]?.data??legacyPassiveRules)}};}
   catch(e){if(['skill_rank_conflict','skill_unavailable','not_found'].includes(e.message))return {status:e.message==='not_found'?404:409,body:{error:e.message}};throw e;}
  }
  const {rows}=await pool.query('SELECT c.id,c.level AS character_level,s.skill_id,s.level,(SELECT d.data FROM content_revisions r JOIN content_definitions d ON d.revision_id=r.id WHERE r.status=\'published\' AND d.kind=\'combat_rules\' AND d.definition_id=\'skills\') AS skill_rules,(SELECT d.data FROM content_revisions r JOIN content_definitions d ON d.revision_id=r.id WHERE r.status=\'published\' AND d.kind=\'combat_rules\' AND d.definition_id=\'passive_skills\') AS passive_rules FROM characters c LEFT JOIN character_skills s ON s.character_id=c.id WHERE c.id=$1 AND c.account_id=$2 ORDER BY s.skill_id',[id,account.id]);
  if(!rows.length)return {status:404,body:{error:'not_found'}};
  const ranks=Object.fromEntries(rows.filter(r=>r.skill_id!==null).map(r=>[r.skill_id,r.level]));
  return {status:200,body:{ranks,...skillTree(rows[0].character_level??1,ranks,validateSkillRules(rows[0].skill_rules??legacySkillRules)),bonuses:passiveSkillBonuses(ranks,rows[0].passive_rules??legacyPassiveRules),previews:Object.fromEntries(skillTree(rows[0].character_level??1,ranks,validateSkillRules(rows[0].skill_rules??legacySkillRules)).nodes.filter(n=>n.rank<10).map(n=>{const current=passiveSkillBonuses(ranks,rows[0].passive_rules??legacyPassiveRules),next=passiveSkillBonuses({...ranks,[n.id]:n.rank+1},rows[0].passive_rules??legacyPassiveRules);return [n.id,Object.fromEntries(Object.keys(next).filter(k=>next[k]!==current[k]).map(k=>[k,Number((next[k]-current[k]).toFixed(10))]))];}))}};
 };
}
