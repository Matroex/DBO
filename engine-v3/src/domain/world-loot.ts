import {rollLoot,validateLootTable,type LootRow,type LootBonus} from './loot.js';
export interface WorldLootTable {rows:readonly (LootRow & {smithBonus?:boolean})[];minimumPlayerLevel?:number}
// Starsze rewizje trwających walk nie zawierają jeszcze tej tabeli.
export function rollMiniatureLoot(table:WorldLootTable|undefined,random:()=>number,relativePct=0){
 return table?rollLoot(table.rows,{gearPct:0,chipPct:0,spiritPct:0,doublePct:0,relativePct},random):[];
}
// Wspólne tabele moba bez własnej listy łupów; z tego samego czyta Baza wiedzy.
export function worldTableKeys(mapId:string,name:string){
 const keys=['common'];
 if(['forest','mountain'].includes(mapId))keys.push('forest');
 if(mapId==='centralForest'&&name==='Leśny Wojownik')keys.push('central_warrior');
 if(mapId==='mountainLake')keys.push('mountain_lake');
 if(mapId==='highTowerForest')keys.push('red_ribbon');
 return keys;
}
export function rollWorldMobLoot(tables:Readonly<Record<string,WorldLootTable>>,input:{mapId:string;name:string;playerLevel:number;smithBonusPct:number;bonuses:LootBonus;customRows?:readonly (LootRow & {smithBonus?:boolean})[];miniPct?:number;hiddenPct?:number},random:()=>number){
 if(!Number.isSafeInteger(input.playerLevel)||input.playerLevel<1||!Number.isFinite(input.smithBonusPct))throw Error('Invalid world loot input');
 const get=(key:string)=>{const t=tables[key];if(!t)throw Error('Missing loot table '+key);validateLootTable(t.rows);return t;};
 const hidden=get('hidden');
 const secret=input.playerLevel>=(hidden.minimumPlayerLevel??100)?rollLoot(hidden.rows,{gearPct:0,chipPct:0,spiritPct:0,doublePct:0,relativePct:input.hiddenPct??0},random):[];
 // Cząsteczki (np. Zenkai) dropią z każdego moba, bez bramki poziomu ukrytej tabeli.
 const particles=tables['particles']?rollLoot(get('particles').rows,{gearPct:0,chipPct:0,spiritPct:0,doublePct:0},random):[];
 const keys=worldTableKeys(input.mapId,input.name);
 const rows=(input.customRows??keys.flatMap(key=>get(key).rows)).map(row=>({...row,chancePct:row.smithBonus?Math.max(0,Math.min(100,row.chancePct+input.smithBonusPct)):row.chancePct}));
 return [...secret,...particles,...rollLoot(rows,input.bonuses,random),...rollMiniatureLoot(tables['miniature'],random,input.miniPct)];
}
