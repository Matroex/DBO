export const spiritKeys=['stats','training','exp','upgrade','battlePoints','adventure','drop','progress','gold','boss','dungeon','attack','combine','rune','merchant'];
export function spiritBonuses(data={}){
 return Object.fromEntries(spiritKeys.map(k=>[k,Math.max(0,Math.min(5,Math.floor(Number(data?.[k])||0)))]));
}
export async function loadSpiritBonuses(c,characterId){
 const {rows:[row]}=await c.query('SELECT bonuses FROM character_spirit_progress WHERE character_id=$1',[characterId]);
 return spiritBonuses(row?.bonuses);
}
export function spiritRewardModifiers(ranks){
 const b=spiritBonuses(ranks);
 return {expPct:20*b.exp,goldPct:20*b.gold,dropPct:b.drop,bossRespawnMinutes:b.boss,trainingPct:b.training,upgradePct:b.upgrade,attackPct:.5*b.attack,statPct:b.stats};
}
