import {loadPlayerSnapshot} from '../src/battle/player-snapshot.mjs';
import {highTowerDungeon} from '../src/battle/high-tower-dungeon.mjs';
import {legacyHighTowerRules} from '../src/content/high-tower-rules.mjs';
import {defaultItemQuality} from '../src/content/item-definition.mjs';
import {dailyTimeZone} from '../src/content/daily-rules.mjs';

export const legacyTowerKeys={towerEntryDay:'dboidle_high_tower_entry_day_v1_',towerPending:'dboidle_high_tower_pending_v1_'};
const invalid=()=>{throw Error('legacy_high_tower_mapping_invalid');};
function calendarDay(raw){
 if(typeof raw!=='string'||!/^\d{4}-\d{1,2}-\d{1,2}$/.test(raw))invalid();
 const [year,month,day]=raw.split('-');
 const value=[year,month.padStart(2,'0'),day.padStart(2,'0')].join('-');
 const ms=Date.parse(value);
 if(!Number.isFinite(ms)||new Date(ms).toISOString().slice(0,10)!==value)invalid();
 return value;
}

export function legacyHighTower(save,level,definitions){
 const entry=save[legacyTowerKeys.towerEntryDay],pending=save[legacyTowerKeys.towerPending];
 if(entry===undefined&&pending===undefined)return null;
 if(level<legacyHighTowerRules().requiredLevel||typeof entry!=='string'||(pending!==undefined&&pending!=='1'))invalid();
 let day,used;
 if(entry.startsWith('{')){
  let row;try{row=JSON.parse(entry);}catch{invalid();}
  if(!row||Array.isArray(row)||Object.keys(row).some(k=>k!=='day'&&k!=='used')||!Number.isSafeInteger(row.used)||row.used<0||row.used>1)invalid();
  day=calendarDay(row.day);used=row.used;
 }else{day=calendarDay(entry);used=1;}
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:dailyTimeZone}).format(new Date());
 if(day>today||pending&&!used)invalid();
 const chest=definitions.find(d=>d.kind==='item'&&d.id==='high-tower-chest')?.data;
 const quality=pending&&defaultItemQuality(chest);
 if(pending&&!quality)invalid();
 return {day,used,pendingLoot:pending?[{definitionId:'high-tower-chest',qualityId:quality,quantity:1}]:[]};
}

export async function persistLegacyHighTower(c,characterId,revisionId,tower){
 if(!tower)return;
 if(tower.used)await c.query('INSERT INTO character_high_tower_entries(character_id,entry_day) VALUES($1,$2)',[characterId,tower.day]);
 if(!tower.pendingLoot.length)return;
 const {maxHp,maxKi}=await loadPlayerSnapshot(c,characterId,revisionId);
 const now=Date.now();
 const state={started:now,processedThrough:now,mode:'dungeon',dungeonStage:29,status:'finished',outcome:'win',kills:0,
  enemies:[],hero:{hp:maxHp,maxHp,ki:maxKi,maxKi},pendingLoot:tower.pendingLoot,legacyImported:true};
 await c.query("INSERT INTO active_world_battles(character_id,revision_id,encounter_id,status,state) VALUES($1,$2,$3,'finished',$4::jsonb)",[characterId,revisionId,highTowerDungeon.id,JSON.stringify(state)]);
}
