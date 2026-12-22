// Zwykli World Bossy: zasady z kreatora (combat_rules/world_bosses). Plik czyta też przeglądarka.
export const essenceTiers=['uncommon','rare','epic','legendary','mythic'];
export const worldBossDefaults=Object.freeze({roamMinutes:5,lossCooldownSeconds:60,strengthPct:50,lootRolls:10,
 essenceChances:{uncommon:75,rare:50,epic:10,legendary:1,mythic:0.01},bosses:[]});
export const maxBossLoot=100;
export function validateWorldBosses(data){
 const need=ok=>{if(!ok)throw Error('invalid_content_definition');};
 const record=v=>v&&typeof v==='object'&&!Array.isArray(v);
 const num=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
 const int=(v,min,max)=>num(v,min,max)&&Number.isSafeInteger(v);
 const id=v=>typeof v==='string'&&/^[a-z0-9][a-z0-9_-]{0,63}$/.test(v);
 const itemId=v=>typeof v==='string'&&/^[a-z0-9][a-z0-9_.:-]{0,127}$/.test(v);
 need(record(data)&&int(data.roamMinutes,1,1440)&&int(data.lossCooldownSeconds,0,86400)&&num(data.strengthPct,0,1000)&&int(data.lootRolls,0,100));
 need(record(data.essenceChances)&&essenceTiers.every(t=>num(data.essenceChances[t],0,100)));
 need(Array.isArray(data.bosses)&&data.bosses.length<=50&&new Set(data.bosses.map(b=>b?.id)).size===data.bosses.length);
 for(const b of data.bosses){
  need(record(b)&&id(b.id)&&typeof b.name==='string'&&b.name.trim()&&b.name.length<=100&&itemId(b.essence)&&int(b.respawnMinutes,0,525600));
  // Poziom tylko się wyświetla; nie ogranicza, kto może walczyć.
  need(b.level===undefined||int(b.level,1,1000000));
  need(typeof b.image==='string'&&/^assets\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.(?:png|webp|jpe?g|gif)$/i.test(b.image));
  need(Array.isArray(b.maps)&&b.maps.length<=200&&b.maps.every(m=>typeof m==='string'&&m.length>0&&m.length<=128));
  need(Array.isArray(b.loot)&&b.loot.length<=maxBossLoot&&b.loot.every(r=>record(r)&&itemId(r.itemId)&&num(r.weight,0.000001,1e9)&&int(r.quantity,1,1000000)));
 }
 return data;
}
// Grupowi („światowi”) World Bossy: combat_rules/group_bosses. Stałe statystyki z kreatora.
export const groupBossStats=['hp','attack','defense','speed','intelligence','critChance','critDamage','armorPenetration','criticalDamageReduction','techniqueReductionPct'];
export const groupBossDefaults=Object.freeze({level:1,standHours:15,respawnHours:24,roundSeconds:60,pool:100});
export function validateGroupBosses(data){
 const need=ok=>{if(!ok)throw Error('invalid_content_definition');};
 const record=v=>v&&typeof v==='object'&&!Array.isArray(v);
 const num=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
 const int=(v,min,max)=>num(v,min,max)&&Number.isSafeInteger(v);
 const itemId=v=>typeof v==='string'&&/^[a-z0-9][a-z0-9_.:-]{0,127}$/.test(v);
 need(record(data)&&Array.isArray(data.bosses)&&data.bosses.length<=50&&new Set(data.bosses.map(b=>b?.id)).size===data.bosses.length);
 for(const b of data.bosses){
  need(record(b)&&typeof b.id==='string'&&/^[a-z0-9][a-z0-9_-]{0,63}$/.test(b.id)&&typeof b.name==='string'&&b.name.trim()&&b.name.length<=100);
  need(typeof b.image==='string'&&/^assets\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.(?:png|webp|jpe?g|gif)$/i.test(b.image));
  need(int(b.level,1,1000000)&&num(b.standHours,0.01,720)&&num(b.respawnHours,0,720)&&int(b.roundSeconds,10,3600)&&int(b.pool,1,1000));
  need(record(b.stats)&&groupBossStats.every(k=>num(b.stats[k],0,1e15))&&b.stats.hp>=1);
  need(Array.isArray(b.maps)&&b.maps.length<=200&&b.maps.every(m=>typeof m==='string'&&m.length>0&&m.length<=128));
  need(Array.isArray(b.loot)&&b.loot.length<=maxBossLoot&&b.loot.every(r=>record(r)&&itemId(r.itemId)&&num(r.weight,0.000001,1e9)&&int(r.quantity,1,1000000)));
 }
 return data;
}
export const bossPortrait=name=>'assets/ui/moby/'+String(name??'').toLowerCase().replace(/ł/g,'l').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')+'.webp';
