import {ownValue} from '../../dist/domain/own.js';
// Kula Energii KI: postęp należy do konkretnej sztuki (inventory_items.attributes.orb), zbiera go tylko założona.
import {orbSlotKey} from '../client/item-categories.mjs';
import {dailyTimeZone} from '../content/daily-rules.mjs';
import {kiView,kiKinds,kiDefinitionId,wheelBonuses} from './ki-energy.mjs';

export const orbAttributes=Object.freeze({'energia-ki-niebieska':'ki','energia-ki-czerwona':'strength','energia-ki-biala':'speed','energia-ki-zielona':'endurance','energia-ki-ciemnofioletowa':'intelligence'});
export const orbBonusPct=20;
export const orbDailyOpponentLimit=10;
export const orbMaxLevel=50;
export const orbBars=Object.freeze({
 mob:{step:10,exp:150,power:1},
 guild:{step:1000,exp:50,power:1},
 pvp:{step:5,exp:400,power:3},
 train:{step:2,exp:1000,power:3},
 damage:{step:10000,exp:100,power:1}
});
export const orbGates=Object.freeze({
 10:{players:10,frags:50,fame:500,power:100},
 20:{players:25,frags:100,fame:1000,power:300},
 30:{players:50,frags:150,fame:2000,power:600},
 40:{players:100,frags:200,fame:3500,power:1200},
 49:{players:200,frags:250,fame:5000,power:2000}
});
const steps=(from,step,count)=>Array.from({length:count},(_,i)=>from+i*step);
// EXP na kolejny poziom: indeks 0 to 1→2.
export const orbExpTable=Object.freeze([
 ...steps(100,100,5),...steps(1000,1000,5),10000,12000,13000,14000,15000,
 ...[20000,30000,40000,50000,60000,70000].flatMap(from=>steps(from,1000,5)),
 ...steps(80000,1000,4)
]);

export const orbQuality=level=>level>=50?'mythic':['common','uncommon','rare','epic','legendary'][Math.min(4,Math.floor((level-1)/10))];
export const orbName=level=>'Kula Energii KI - '+(level>=50?'Anielska':['Słaba','Średnia','Silna','Boska','Zniszczenia'][Math.min(4,Math.floor((level-1)/10))]);

export function readOrb(attributes){
 const o=attributes?.orb??{};
 const bars=Object.fromEntries(Object.keys(orbBars).map(key=>[key,{v:0,n:0,...o.bars?.[key]}]));
 return {level:1,exp:0,power:0,players:0,frags:0,...o,bars};
}
// Każdy poziom daje +5 mocy, reszta pochodzi z przekazań.
export const orbPower=orb=>orb.power+5*(orb.level-1);
const need=orb=>orbExpTable[orb.level-1]??0;
export const orbWaiting=orb=>!!orbGates[orb.level]&&orb.exp>=need(orb);
const barNeed=(key,bar)=>orbBars[key].step*(bar.n+1);
function levelUp(orb){
 while(orb.level<orbMaxLevel&&!orbGates[orb.level]&&orb.exp>=need(orb)){orb.exp-=need(orb);orb.level++;}
}

export function addOrbProgress(orb,{mob=0,guild=0,pvp=0,train=0,players=0,frags=0,damage=null}){
 const next=structuredClone(orb);
 for(const [key,amount] of Object.entries({mob,guild,pvp,train}))next.bars[key].v=Math.min(Number.MAX_SAFE_INTEGER,next.bars[key].v+amount);
 next.players+=players;next.frags+=frags;
 // Pasek obrażeń to najlepsza pojedyncza walka, nie suma. „spent” nie pozwala drugi raz wykorzystać obrażeń przekazanych już z trwającej walki.
 if(damage){
  const bar=next.bars.damage,spent=bar.fight===damage.fight?bar.spent??0:0,left=Math.round(damage.total)-spent;
  if(left>bar.v)Object.assign(bar,{v:left,fight:damage.fight,spent});
 }
 return next;
}

export function transferOrbBar(orb,key,expPct=0){
 if(!Object.hasOwn(orbBars,key))throw Error('invalid_request');
 if(orbWaiting(orb))throw Error('orb_waiting_quality');
 const next=structuredClone(orb),bar=next.bars[key],threshold=barNeed(key,bar);
 if(bar.v<threshold)throw Error('orb_bar_not_full');
 bar.v-=threshold;bar.n++;
 if(key==='damage')bar.spent=(bar.spent??0)+threshold;
 next.power+=orbBars[key].power;
 if(next.level<orbMaxLevel){next.exp+=Math.floor(orbBars[key].exp*(1+expPct/100));levelUp(next);}
 return next;
}

export function orbRequirements(orb,fame){
 // Wymagania najbliższej jakości widać przez cały czas; po mitycznej nie ma żadnych.
 const level=Object.keys(orbGates).map(Number).find(gate=>gate>=orb.level),gate=orbGates[level];
 if(!gate)return null;
 return [['level',orb.level,level],['players',orb.players,gate.players],['fame',fame,gate.fame],['frags',orb.frags,gate.frags],['power',orbPower(orb),gate.power]]
  .map(([key,have,required])=>({key,have,required}));
}

export function upgradeOrb(orb,fame){
 if(!orbWaiting(orb)||orbRequirements(orb,fame).some(r=>r.have<r.required))throw Error('orb_requirements');
 const next=structuredClone(orb);
 // Poza pełnym paskiem EXP, który daje następny poziom, nic nie jest pobierane; liczniki graczy i fragów zaczynają się od nowa.
 next.exp-=need(next);next.level++;next.players=0;next.frags=0;
 levelUp(next);
 return next;
}

// Dane dla okna kuli. Paski bez liczb: tylko procent.
export function orbView(item,fame){
 const orb=readOrb(item.attributes),maxed=orb.level>=orbMaxLevel,waiting=orbWaiting(orb),requirements=orbRequirements(orb,fame);
 return {level:orb.level,maxLevel:orbMaxLevel,name:orbName(orb.level),attribute:ownValue(orbAttributes,item.definition_id)??null,bonusPct:orbBonusPct,
  expPct:maxed?100:Math.min(100,Math.floor(orb.exp/need(orb)*100)),power:orbPower(orb),waiting,
  bars:Object.keys(orbBars).map(key=>{const pct=Math.min(100,Math.floor(orb.bars[key].v/barNeed(key,orb.bars[key])*100));return {key,pct,ready:pct>=100&&!waiting};}),
  requirements,canUpgrade:waiting&&requirements.every(r=>r.have>=r.required),
  wheel:Object.entries(item.attributes?.wheel??{}).map(([kind,e])=>({kind,definitionId:kiDefinitionId(kind),name:'KI '+kiKinds[kind].label,quality:e.quality,ki:kiView(kiDefinitionId(kind),e.quality,e.level,e)}))};
}

// Doba limitu przeciwnika; ta sama w zapisie pojedynku i w sprzątaniu.
export const orbDaySql=at=>`(${at} AT TIME ZONE '${dailyTimeZone}')::date`;

async function lockWorn(c,characterId){
 const {rows}=await c.query('SELECT id,definition_id,attributes FROM inventory_items WHERE character_id=$1 AND equipment_slot=$2 FOR UPDATE',[characterId,orbSlotKey]);
 return rows?.[0]&&Object.hasOwn(orbAttributes,rows[0].definition_id)?rows[0]:null;
}
const save=(c,id,orb)=>c.query("UPDATE inventory_items SET attributes=jsonb_set(attributes,'{orb}',$2::jsonb),quality_id=$3 WHERE id=$1",[id,JSON.stringify(orb),orbQuality(orb.level)]);

// Zapis tylko, gdy postęp coś zmienił.
async function advance(c,worn,gain){
 const orb=readOrb(worn.attributes),next=addOrbProgress(orb,gain);
 if(JSON.stringify(next)===JSON.stringify(orb))return false;
 await save(c,worn.id,next);
 return true;
}

// Wewnętrzne: wywołujący ma transakcję. Bez założonej kuli nic się nie dzieje.
export async function collectOrbProgress(c,characterId,gain){
 if(!gain.damage&&!['mob','guild','pvp','train','players','frags'].some(key=>gain[key]>0))return false;
 const worn=await lockWorn(c,characterId);
 return worn?advance(c,worn,gain):false;
}

// Pojedynek z graczem: obrażenia liczą się zawsze, wygrana najwyżej 10 razy dziennie z tym samym przeciwnikiem.
export async function recordOrbDuel(c,characterId,{opponentId,won,frag=false,damage}){
 const worn=await lockWorn(c,characterId);
 if(!worn)return;
 let counted=false;
 if(won){
  const {rowCount}=await c.query(`INSERT INTO character_ki_orb_opponents(character_id,opponent_id,day,uses)
   VALUES($1,$2,${orbDaySql('clock_timestamp()')},1) ON CONFLICT(character_id,opponent_id,day)
   DO UPDATE SET uses=character_ki_orb_opponents.uses+1 WHERE character_ki_orb_opponents.uses<$3`,[characterId,opponentId,orbDailyOpponentLimit]);
  counted=rowCount>0;
 }
 await advance(c,worn,{damage,...counted&&{pvp:1,players:1,frags:frag?1:0}});
}

// Na mapie każdy pokonany mob to osobna walka: zadane mu obrażenia to jego całe HP (cios nie przekracza pozostałego HP).
// Wystarczy największy, bo pasek i tak bierze najlepszą pojedynczą walkę. Boss to jedna walka od początku do końca.
export function worldFightDamage(state,kills,battleId){
 if(state.mode==='boss')return state.totalDamage?{fight:battleId,total:state.totalDamage}:null;
 const best=kills.reduce((top,kill)=>Math.max(top,kill.enemy.max),0);
 return best?{fight:battleId+':'+state.kills,total:best}:null;
}

// Obrażenia jednej strony z dziennika pojedynku (krwawienie należy do strony przeciwnej niż tura).
export function duelDamage(log,side){
 let total=0;
 for(const turn of log??[])for(const ev of turn.events??[]){
  const d=Number(ev.damage)||0;
  if(d>0&&((ev.kind==='hit'||ev.kind==='technique')&&turn.side===side||ev.kind==='bleedTick'&&turn.side!==side))total+=d;
 }
 return total;
}

// Przyciski okna: przekazanie paska i podniesienie jakości (kula z plecaka albo założona).
export async function changeOrb(c,{characterId,itemId,action,bar,fame}){
 const {rows:[item]}=await c.query('SELECT id,definition_id,attributes,equipment_slot FROM inventory_items WHERE id=$1 AND character_id=$2 FOR UPDATE',[itemId,characterId]);
 if(!item||!Object.hasOwn(orbAttributes,item.definition_id))throw Error('Item not available');
 const orb=readOrb(item.attributes);
 const expPct=item.equipment_slot===orbSlotKey?wheelBonuses(item.attributes?.wheel).orbExpPct??0:0;
 await save(c,item.id,action==='orbTransfer'?transferOrbBar(orb,bar,expPct):upgradeOrb(orb,fame));
}
