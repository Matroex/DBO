// Łowienie: przynęty, szanse, ryby i nagrody z małży. Plik czyta też kreator w przeglądarce.
export const fishingRuleId='fishing';
export const rodId='wedka',bonesId='osci',shellId='malz';
export const rodMaxLevel=10,sessionMinutes=720;
export const fishStats=Object.freeze(['xp','gold','training','drop','mini']);
const fish=(key,weight,stat,value)=>({rawId:'ryba-'+key,deadId:'zabita-'+key,friedId:'smazona-'+key,weight,stat,value,minutes:60});
// Kolejność przynęt = od najlepszej.
export const defaultFishingRules=()=>structuredClone({
 greeting:'Witaj nad wodą! Masz tu swoją pierwszą wędkę. Przynęty kupisz w Aktywności → Łowiectwo.',
 rodPrice:1000000,
 baits:[
  {itemId:'przyneta-robaki',price:500,catchPct:10,rarePct:5},
  {itemId:'przyneta-drobne-ryby',price:350,catchPct:8,rarePct:3},
  {itemId:'przyneta-mieszanka',price:200,catchPct:6,rarePct:2},
  {itemId:'przyneta-kukurydza',price:100,catchPct:5,rarePct:1}
 ],
 catchPct:[5,10,15,20,25,30,35,40,45,50,60],
 rarePct:[1,5,10,15,20,25,30,35,40,45,50],
 upgradePct:[90,80,70,60,50,40,35,30,25,20],
 upgradePoints:[30,60,90,120,150,180,210,240,270,300],
 fish:[fish('karp',40,'xp',5),fish('sum',30,'gold',10),fish('pstrag',20,'training',3),fish('szczupak',10,'drop',5)],
 kill:{fish:70,bones:25,shell:5},
 shell:[
  {itemId:null,weight:40},{itemId:'perla',weight:25},{itemId:'perla-bogow',weight:10},{itemId:'perla-zniszczenia',weight:8},
  {itemId:'perla-smoka',weight:7},{itemId:'lost-enhancement-scroll',weight:4},{itemId:'smocze-zyczenie',weight:3},{itemId:'miniaturowe-smocze-kule',weight:3}
 ]
});
const record=x=>x&&typeof x==='object'&&!Array.isArray(x);
const need=ok=>{if(!ok)throw Error('invalid_content_definition');};
const keys=(x,count)=>need(record(x)&&Object.keys(x).length===count);
const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const pct=v=>Number.isFinite(v)&&v>=0&&v<=100;
const id=v=>typeof v==='string'&&/^[a-z0-9][a-z0-9_.:-]{0,127}$/.test(v);
const list=(v,min,max,check)=>{need(Array.isArray(v)&&v.length>=min&&v.length<=max);v.forEach(check);};
const unique=values=>need(new Set(values).size===values.length);
export function validateFishingRules(data){
 keys(data,10);
 need(typeof data.greeting==='string'&&data.greeting.length<=500);
 need(int(data.rodPrice,1,1e12));
 list(data.baits,1,10,b=>{keys(b,4);need(id(b.itemId)&&int(b.price,1,1e12)&&pct(b.catchPct)&&pct(b.rarePct));});
 unique(data.baits.map(b=>b.itemId));
 for(const [values,size] of [[data.catchPct,11],[data.rarePct,11],[data.upgradePct,10]])list(values,size,size,v=>need(pct(v)));
 list(data.upgradePoints,10,10,v=>need(int(v,1,100000)));
 list(data.fish,1,50,f=>{keys(f,7);need(id(f.rawId)&&id(f.deadId)&&id(f.friedId)&&int(f.weight,1,1000000)&&fishStats.includes(f.stat)&&int(f.value,1,1000)&&int(f.minutes,1,10080));});
 unique(data.fish.flatMap(f=>[f.rawId,f.deadId,f.friedId]));
 keys(data.kill,3);need(['fish','bones','shell'].every(k=>int(data.kill[k],0,1000000))&&data.kill.fish+data.kill.bones+data.kill.shell>0);
 list(data.shell,1,100,r=>{keys(r,2);need((r.itemId===null||r.itemId===''||id(r.itemId))&&int(r.weight,1,1000000));});
 return structuredClone(data);
}
export async function loadFishingRules(c,revisionId=null){
 const {rows:[row]}=await c.query("SELECT d.data FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE d.kind='combat_rules' AND d.definition_id='fishing' AND (($1::uuid IS NULL AND r.status='published') OR r.id=$1)",[revisionId]);
 return validateFishingRules(row?.data??defaultFishingRules());
}
// Efekt zjedzonej ryby w character_shop_effects: bonus zapisany w kluczu, więc zmiana zasad nie przelicza go wstecz.
export const fishEffectKey=f=>'ryba:'+f.stat+':'+f.value+':'+f.friedId;
export const parseFishEffect=key=>{const m=/^ryba:(xp|gold|training|drop|mini):(\d+):(.+)$/.exec(key);return m?{stat:m[1],value:Number(m[2]),itemId:m[3]}:null;};
export const fishingItemIds=rules=>[rodId,bonesId,shellId,...rules.baits.map(b=>b.itemId),...rules.fish.flatMap(f=>[f.rawId,f.deadId,f.friedId]),...rules.shell.map(r=>r.itemId).filter(Boolean)];
