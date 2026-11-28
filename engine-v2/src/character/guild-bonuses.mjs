export function guildBonuses(level=0,buildings={}){
 const n=Math.max(0,Math.min(50,Math.trunc(Number(level)||0)));
 const percent=n>=40,extra=Math.max(0,n-40);
 const b=(key,max=50)=>n?Math.max(0,Math.min(max,Math.trunc(Number(buildings?.[key])||0))):0;
 return {
 hp:!percent&&n?10+20*(n-1):0,stats:percent?0:10*Math.max(0,n-10),
 attack:percent?0:Math.max(0,n-20),ki:!percent&&n>=31?100+50*(n-31):0,
 hpPct:(percent?1+extra:0)+b('pantry')/10,kiPct:(percent?1+extra:0)+b('spirit')/10,
 statsPct:(percent?1+extra*.5:0)+b('arena')/10,damagePct:percent?1+extra*.5:0,
 defensePct:percent?1+extra*.5:0,mobLevel:n===50?120:0,
 training:b('training'),education:10*b('education'),smith:b('smith'),regen:b('beds'),
 warLimitBonus:b('wars',5),depositExpPct:b('command')
 };
}
export async function loadGuildBonuses(c,characterId){
 const {rows:[g]}=await c.query('SELECT g.level,g.buildings FROM guild_members m JOIN guilds g ON g.id=m.guild_id WHERE m.character_id=$1',[characterId]);
 return guildBonuses(g?.level,g?.buildings);
}
