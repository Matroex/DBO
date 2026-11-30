// Legacy quest text and mob labels differ in capitalization. Preserve accents,
 // variants and all other characters; use identical comparison in audit and settlement.
const key=value=>typeof value==='string'?value.normalize('NFC').toLocaleLowerCase('pl-PL'):null;
export function matchesQuestEnemyName(target,actual){
 const a=key(target),b=key(actual);return a!==null&&a.length>0&&a===b;
}
