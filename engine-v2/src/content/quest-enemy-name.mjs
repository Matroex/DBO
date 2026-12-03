// Legacy quest text and mob labels differ in capitalization. Preserve accents,
 // variants and all other characters; use identical comparison in audit and settlement.
const key=value=>typeof value==='string'?value.normalize('NFC').toLocaleLowerCase('pl-PL'):null;
export function matchesQuestEnemyName(target,actual){
 const a=key(target),b=key(actual);return a!==null&&a.length>0&&a===b;
}

// Only canonical variant IDs identify a common mob family. Never strip a
// suffix from an arbitrary custom enemy label or trust a client-supplied name.
export function baseMobId(enemyId,mapId,variant){
 if(typeof mapId!=='string'||!Number.isInteger(variant)||variant<1||variant>3)return null;
 const prefix=mapId.toLowerCase()+':mob:';
 return enemyId===prefix+(variant-1)?prefix+'0':null;
}
export function matchesQuestKill(step,{mapId,name,variant,baseName}){
 if(step?.requirement!=='kill'||step.mapId!==mapId)return false;
 const allowed=step.killVariants;
 if(allowed?.length&&!allowed.includes(variant-1))return false;
 // Questy z main nie mają listy wariantów i liczą też moby „(Silny)” i „(Super)”.
 return matchesQuestEnemyName(step.target,name)||allowed?.length!==0&&matchesQuestEnemyName(step.target,baseName);
}
