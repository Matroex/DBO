import {legacyGuildRules,legacyGuildLevelRules,validateGuildRules,guildBuildingLevel} from '../content/guild-rules.mjs';
import {hqEffects,warsawToday} from './guild-hq-rules.mjs';
export function guildBonuses(level=0,buildings={},rules=legacyGuildRules()){
 const n=Math.max(0,Math.min(50,Math.trunc(Number(level)||0)));
 const l=rules.levelBonuses??legacyGuildLevelRules(),percent=n>=l.percentFrom,extra=Math.max(0,n-l.percentFrom);
 const b=key=>n?guildBuildingLevel(buildings,key)*rules.buildings[key].bonus:0;
 return {
 hp:!percent&&n?l.hpStart+l.hpPerLevel*(n-1):0,stats:percent?0:l.statsPerLevel*Math.max(0,n-l.statsAfter),
 attack:percent?0:l.attackPerLevel*Math.max(0,n-l.attackAfter),ki:!percent&&n>=l.kiFrom?l.kiStart+l.kiPerLevel*(n-l.kiFrom):0,
 hpPct:(percent?l.hpPctStart+extra*l.hpPctPerLevel:0)+b('pantry'),kiPct:(percent?l.kiPctStart+extra*l.kiPctPerLevel:0)+b('spirit'),
 statsPct:(percent?l.statsPctStart+extra*l.statsPctPerLevel:0)+b('arena'),damagePct:percent?l.damagePctStart+extra*l.damagePctPerLevel:0,
 defensePct:percent?l.defensePctStart+extra*l.defensePctPerLevel:0,mobLevel:n===50?l.mobLevelAt50:0,
 training:b('training'),education:b('education'),smith:b('smith'),regen:b('beds'),
 warLimitBonus:b('wars'),depositExpPct:b('command')
 };
}
export async function loadGuildBonuses(c,characterId,revisionId=null){
 const catalog=revisionId?'$2::uuid':"(SELECT id FROM content_revisions WHERE status='published')";
 const {rows:[g]}=await c.query(`SELECT g.level,g.buildings,d.data AS guild_rules,(SELECT jsonb_object_agg(u.key,u.level) FROM guild_hq_upgrades u WHERE u.guild_id=g.id) AS hq_upgrades,(SELECT b.active FROM guild_hq_buffs b WHERE b.guild_id=g.id AND b.day=${warsawToday}) AS hq_buffs FROM guild_members m JOIN guilds g ON g.id=m.guild_id LEFT JOIN content_definitions d ON d.revision_id=${catalog} AND d.kind='combat_rules' AND d.definition_id='guild_rules' WHERE m.character_id=$1`,revisionId?[characterId,revisionId]:[characterId]);
 return guildFrom(g,validateGuildRules(g?.guild_rules??legacyGuildRules()));
}
// g: wiersz gildii postaci (level, buildings, hq_upgrades, hq_buffs) albo nic.
export const guildFrom=(g,rules)=>({...guildBonuses(g?.level,g?.buildings,rules),hq:hqEffects(g?.hq_upgrades??{},g?.hq_buffs??0)});
