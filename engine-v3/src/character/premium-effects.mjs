// Sklep Premium: efekty czasowe (character_shop_effects) i użycie przedmiotów z plecaka.
import {randomUUID} from 'node:crypto';

export const timedItems=['buty-odrzutowe','kula-doswiadczenia','smoczy-radar-precyzyjny','umowa-handlarza'];
export const itemDays=[7,14,30];
export const bossBeanId='magiczna-fasolka';
export const guildBoostId='wzmocnienie-gildii';
export const warehouseExtraId='rozszerzenie-magazynu';
export const upgrades={
 'ulepszenie-trening':'Trening do 12 godzin',
 'ulepszenie-kolejka':'Drugi trening w kolejce',
 'ulepszenie-duch':'Rozwój duchowy do 6 godzin'
};
export const guildBoost={xp:50,gold:10,guildPointsPct:100};
export const bootsTravelPct=100;

// „id” → 7 dni, „id-14”, „id-30”.
export function timedItem(definitionId){
 const [,key,suffix]=/^(.*?)(?:-(14|30))?$/.exec(definitionId)??[];
 return timedItems.includes(key)?{key,days:Number(suffix??7)}:null;
}
export const isPremiumItem=id=>id===bossBeanId||!!timedItem(id);

// Kolejne użycie dokleja nowy odcinek czasu na końcu poprzedniego.
export async function queueEffect(c,characterId,key,hours){
 const {rows:[row]}=await c.query(`WITH t AS (SELECT clock_timestamp() AS ts), last AS
 (SELECT max(ends_at) AS until FROM character_shop_effects WHERE character_id=$1 AND item_id=$2)
 INSERT INTO character_shop_effects(character_id,item_id,starts_at,ends_at)
 SELECT $1,$2,greatest(ts,until),greatest(ts,until)+$3*interval '1 hour' FROM t,last RETURNING ends_at`,[characterId,key,hours]);
 return row.ends_at;
}
export async function hasEffect(c,characterId,key){
 const {rows}=await c.query('SELECT 1 FROM character_shop_effects WHERE character_id=$1 AND item_id=$2 AND starts_at<=clock_timestamp() AND ends_at>clock_timestamp() LIMIT 1',[characterId,key]);
 return rows.length>0;
}
export async function usePremiumItem(c,characterId,definitionId){
 if(definitionId===bossBeanId){
  const {rows}=await c.query(`SELECT 1 FROM boss_victories v JOIN battle_records b ON b.id=v.battle_id JOIN characters h ON h.id=v.character_id
   WHERE v.character_id=$1 AND v.victory_day>=((now()-interval '1 day') AT TIME ZONE 'UTC')::date-1 AND b.created_at>greatest(coalesce(h.boss_reset_at,'-infinity'),now()-interval '1 day') LIMIT 1`,[characterId]);
  if(!rows.length)throw Error('no_boss_cooldown');
  await c.query('UPDATE characters SET boss_reset_at=clock_timestamp() WHERE id=$1',[characterId]);
  return {bossReset:true,operation:randomUUID()};
 }
 const {key,days}=timedItem(definitionId);
 return {end:(await queueEffect(c,characterId,key,days*24)).toISOString()};
}
