// Słowo zamiast szansy w oknach gry („Możliwy drop”, bossowie): te same progi i ręczne słowa co w Bazie wiedzy.
import {revisionContent} from './content-cache.mjs';
import {knowledgeRuleId,defaultKnowledgeRules,chanceWord} from './knowledge-rules.mjs';

export async function chanceWords(c,revisionId){
 const rules=await revisionContent(c,revisionId,'knowledge-rules',async()=>
  (await c.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='combat_rules' AND definition_id=$2",[revisionId,knowledgeRuleId])).rows[0]?.data??defaultKnowledgeRules());
 return (pct,itemId,...sources)=>rules.overrides.find(o=>o.item===itemId&&sources.includes(o.source))?.word??chanceWord(rules.words,pct);
}
