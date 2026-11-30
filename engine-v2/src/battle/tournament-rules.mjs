export const tournamentCategories=Object.freeze({
 '1-20':Object.freeze({min:1,max:20,premium:5,chest:'turniej-skrzynka-mala'}),
 '21-50':Object.freeze({min:21,max:50,premium:10,chest:'turniej-skrzynka-srednia'}),
 '51-100':Object.freeze({min:51,max:100,premium:13,chest:'turniej-skrzynka-duza'})
});
export const tournamentFee=10000n;
export const tournamentGoldReward=50000n;
export const tournamentCapacity=32;
export async function tournamentClock(c){
 const {rows:[clock]}=await c.query("SELECT local_time::date::text AS day, CASE WHEN local_time::time<time '15:00' THEN 'before' WHEN local_time::time<time '18:00' THEN 'open' ELSE 'closed' END AS phase FROM (SELECT clock_timestamp() AT TIME ZONE 'Europe/Warsaw' AS local_time) clock");
 return clock;
}
export function tournamentCategory(id){
 if(!Object.hasOwn(tournamentCategories,id))throw Error('invalid_request');
 return tournamentCategories[id];
}
