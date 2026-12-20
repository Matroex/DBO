// checked_day is the last day processed (completed or missed). Today stays open until claim 3.
export function projectStreak(row){
 const missed=Math.max(0,row?.missed??0),shields=row?.shields??0,days=row?.days??0;
 if(!days)return {days:0,shields};
 return {days:missed>shields?0:days,shields:Math.max(0,shields-missed)};
}
export async function streak(c,id,day=null){
 const {rows:[row]}=await c.query(`SELECT days,shields,completed_day::text,
 COALESCE($2::date,(now() AT TIME ZONE 'Europe/Warsaw')::date)-checked_day-1 AS missed
 FROM character_streaks WHERE character_id=$1`,[id,day]);
 return {...projectStreak(row),completed:day!=null&&row?.completed_day===day};
}
// Caller holds the character lock.
export async function updateStreak(c,id,day,shield=false){
 const state=await streak(c,id,day);
 if(shield&&state.shields>=2)throw Error('shop_limit');
 if(!shield&&state.completed)return;
 await c.query(`INSERT INTO character_streaks(character_id,checked_day,completed_day,days,shields)
 VALUES($1,$2::date-$3::int,CASE WHEN $4 THEN $2::date END,$5,$6)
 ON CONFLICT(character_id) DO UPDATE SET checked_day=excluded.checked_day,
 completed_day=coalesce(excluded.completed_day,character_streaks.completed_day),days=excluded.days,shields=excluded.shields`,
 [id,day,Number(shield&&!state.completed),!shield,state.days+Number(!shield),state.shields+Number(shield)]);
}
export function streakStats(days){
 return {...days>=7&&{bossDamageBonusPct:10,attackValuePct:1},...days>=14&&{defensePct:1,upgradeChancePct:1}};
}
export async function dragonReward(c,id,amount){
 return BigInt(amount)+(BigInt(amount)>0n&&(await streak(c,id)).days>=30?1n:0n);
}
