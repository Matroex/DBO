import {revisionContent,revisionDefinitions} from '../content/content-cache.mjs';
import {validateCombatRules} from '../../dist/domain/combat.js';
import {validateTechniqueRules} from '../../dist/domain/techniques.js';
import {legacyBeanRules,validateBeanRules,legacyWorldStatusRules,validateWorldStatusRules} from '../../dist/domain/world-effects.js';
// Sprawdzone reguły walki jednej rewizji. Bonusy kwatery dla fasolek dokładamy osobno, bo zależą od gildii.
export const battleRules=(c,revisionId)=>revisionContent(c,revisionId,'battle-rules',async()=>{
 const rules=Object.fromEntries(await revisionDefinitions(c,revisionId,'combat_rules',['hit','techniques','world_beans','world_status_effects']));
 return {combat:validateCombatRules(rules.hit),techniques:validateTechniqueRules(rules.techniques),statusRules:validateWorldStatusRules(rules.world_status_effects??legacyWorldStatusRules),beanRules:validateBeanRules(rules.world_beans??legacyBeanRules)};
});
