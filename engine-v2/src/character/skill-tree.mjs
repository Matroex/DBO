// Exact legacy tree: one point per five character levels, no reset.
export const skillNodes=Object.freeze([
 ['medytacja','Mistrz Medytacji',[]],['trening','Trening ponad wszystko',['medytacja']],['ogluszenie','Ogłuszający Cios',['medytacja']],['kowalstwo','Podstawowe Kowalstwo',['medytacja']],['mistrz','Prawdziwy Mistrz',['trening','ki']],['ki','Pierwsze Kroki KI',['trening','ogluszenie','kowalstwo']],['kowalstwo2','Zaawansowane Kowalstwo',['kowalstwo','ki']],['postawa','Postawa do walki',['ki']],['bron','Mistrz obrony',['postawa']],['uderzenie','Uderzenie KI',['postawa']],['wszystko','Wszystko albo nic',['postawa']],['pogromca','Pogromca Potworów',['wszystko']],['krwawe','Krwawe Uderzenie',['pogromca']]
]);
export const legacySkillRules=Object.freeze({levelsPerPoint:5});
export function validateSkillRules(r){
 if(!r||typeof r!=='object'||Array.isArray(r)||Object.keys(r).length!==1||!Number.isSafeInteger(r.levelsPerPoint)||r.levelsPerPoint<1||r.levelsPerPoint>10000)throw Error('invalid_content_definition');
 return {levelsPerPoint:r.levelsPerPoint};
}
export async function loadSkillRules(c){
 const {rows:[row]}=await c.query("SELECT d.data FROM content_revisions r JOIN content_definitions d ON d.revision_id=r.id WHERE r.status='published' AND d.kind='combat_rules' AND d.definition_id='skills'");
 return validateSkillRules(row?.data??legacySkillRules);
}
export function skillTree(level,ranks,rules=legacySkillRules){
 rules=validateSkillRules(rules);
 const rank=id=>Math.max(0,Math.min(10,Math.trunc(Number(ranks[id])||0)));
 const points=Math.max(0,Math.floor(Number(level)/rules.levelsPerPoint)-skillNodes.reduce((n,[id])=>n+rank(id),0));
 return {points,levelsPerPoint:rules.levelsPerPoint,nodes:skillNodes.map(([id,name,req])=>({id,name,rank:rank(id),requires:req,available:points>0&&rank(id)<10&&req.every(x=>rank(x)>=1)}))};
}
export async function spendSkill(pool,accountId,characterId,skillId,expectedRank){
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  const hero=(await c.query('SELECT level FROM characters WHERE id=$1 AND account_id=$2 FOR UPDATE',[characterId,accountId])).rows[0];
  if(!hero)throw Error('not_found');
  const ranks=Object.fromEntries((await c.query('SELECT skill_id,level FROM character_skills WHERE character_id=$1',[characterId])).rows.map(r=>[r.skill_id,r.level]));
  const rules=await loadSkillRules(c);
  const node=skillTree(hero.level,ranks,rules).nodes.find(n=>n.id===skillId);
  if(!node||node.rank!==expectedRank)throw Error('skill_rank_conflict');
  if(!node.available)throw Error('skill_unavailable');
  await c.query('INSERT INTO character_skills(character_id,skill_id,level) VALUES($1,$2,$3) ON CONFLICT(character_id,skill_id) DO UPDATE SET level=excluded.level',[characterId,skillId,node.rank+1]);
  ranks[skillId]=node.rank+1;
  await c.query('COMMIT');
  return {ranks,...skillTree(hero.level,ranks,rules)};
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
