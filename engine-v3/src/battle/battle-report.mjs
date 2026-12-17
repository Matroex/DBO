// Raport z walki w poczcie niesie odnośnik do zapisu walki: kliknięcie raportu odtwarza pojedynek.
// Zapis walki jest zawsze z perspektywy atakującego (player = atakujący, enemy = obrońca), a w raporcie zostają nicki i avatary obu stron.
export async function battleParticipants(c,{characterId,enemyCharacterId=null,enemyName=null}){
 const who=async id=>{
  const {rows:[row]}=await c.query('SELECT c.name,(SELECT sha256 FROM character_avatars WHERE character_id=c.id) AS avatar FROM characters c WHERE c.id=$1',[id]);
  return row?{name:row.name,avatar:row.avatar??null}:{name:'Gracz',avatar:null};
 };
 const attacker=await who(characterId);
 const defender=enemyCharacterId?await who(enemyCharacterId):{name:String(enemyName??'Przeciwnik').slice(0,60),avatar:null};
 return {attacker,defender,enemyIsPlayer:Boolean(enemyCharacterId)};
}
// role: 'attack' | 'defense' | null (null = raport bez dopisku (Atak)/(Obrona)); result z perspektywy odbiorcy raportu.
export const battleAction=(battleId,participants,{role=null,result})=>({type:'battle',battleId,role,result,...participants});
