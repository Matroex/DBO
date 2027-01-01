import {characterDefinitions} from '../content/content-cache.mjs';
import {validateTechniqueUpgrades} from './technique-upgrade-rules.mjs';
import {transformationForms} from './transformations.mjs';
import {raceIds} from '../../dist/domain/content.js';
import {effectList} from '../client/technique-effects.mjs';
import {legacyCannon,techniqueLevels,techniqueRaces,raceAllowed} from '../client/technique-levels.mjs';
export {techniqueLevels,techniqueRaces,raceAllowed};
// Każda technika ma dokładnie 5 poziomów. Koszt KI: stały (costKi) albo % maks. KI (costKiPct), dokładnie jeden z nich.
// Przemiana: PvM to mnożnik statystyk i czas w minutach; PvP: koszt KI i % aktualnego HP, bonus do obrażeń na tury,
// cooldown w turach, mnożnik „obrażeń zwrotnych” (każde kolejne użycie w walce mnoży korzyści i koszty).
// Technika bojowa: obrażenia, cooldown (sekundy na mapie, tury w walkach turowych; puste tury = wartość z Mechaniki technik) i czas w turach.
// Pole poziomu: [warunek, opis do komunikatu].
/** @returns {[(v:any)=>boolean,string]} */
const whole=(min,max)=>[v=>Number.isSafeInteger(v)&&v>=min&&v<=max,`liczba całkowita od ${min} do ${max}`];
/** @returns {[(v:any)=>boolean,string]} */
const decimal=(min,max)=>[v=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max,`liczba od ${min} do ${max}`];
const kiCost={costKi:whole(0,Number.MAX_SAFE_INTEGER),costKiPct:decimal(0.1,100)};
const activeFields={...kiCost,baseDamage:decimal(0,Number.MAX_SAFE_INTEGER),cooldownMs:whole(0,86400000),cooldownRounds:whole(0,100000),durationRounds:whole(1,21),shots:whole(1,20)};
const formFields={...kiCost,costHpPct:decimal(0,95),statMultiplier:decimal(1,100),damagePct:decimal(0,1000),durationMinutes:whole(1,1440),durationRounds:whole(1,21),cooldownRounds:whole(0,100),backlashMultiplier:decimal(1,10)};
const optionalFields=new Set(['costKi','costKiPct','shots']);
// Błąd z nazwą pola: kreator podświetla je i pokazuje komunikat.
/** @param {string} field @param {string} message @returns {never} */
export function invalidTechnique(field,message){
 throw Object.assign(Error('invalid_technique_definition'),{details:{field,message}});
}
// [40b] Efekty poziomu; passive: efekty włączonej przemiany.
function validateEffects(effects,at,level,passive,pvm){
 if(!effects||typeof effects!=='object'||Array.isArray(effects))invalidTechnique(at,'Poziom '+level+': nieprawidłowe efekty.');
 const list=effectList(passive,pvm);
 for(const [id,values] of Object.entries(effects)){
  const def=list.find(e=>e.id===id);
  if(!def)return invalidTechnique(at+'.'+id,'Nieznany efekt: '+id+'.');
  if(!values||typeof values!=='object'||Array.isArray(values))invalidTechnique(at+'.'+id,'Poziom '+level+': brak wartości efektu '+def.label+'.');
  for(const key of Object.keys(values))if(!Object.hasOwn(def.fields,key))invalidTechnique(at+'.'+id+'.'+key,'Nieznane pole efektu: '+key+'.');
  for(const [key,[label,min,max,integer]] of Object.entries(def.fields)){
   const [ok,hint]=(integer?whole:decimal)(min,max);
   if(!ok(values[key]))invalidTechnique(at+'.'+id+'.'+key,'Poziom '+level+', '+def.label+', „'+label+'”: wymagana '+hint+'.');
  }
 }
}
const effectKeys={effects:true,pvmEffects:true};
// Efekty, które zmieniają cios: przy obrażeniach 0 technika nie robiłaby nic.
const hitEffects=['charge','gather','pierce','execute','lifesteal','bleed','crit','unavoidable','seriesBonus','boost'];
function validateLevels(levels,fields,optional,effects){
 const result=validateValues(levels,fields,optional,Object.keys(effects));
 for(const [name,passive] of Object.entries(effects))result.forEach((l,i)=>{
  if(l[name]!==undefined)validateEffects(l[name],'levels.'+i+'.'+name,i+1,passive,name==='pvmEffects');
  const hitEffect=l.baseDamage===0&&hitEffects.find(id=>l[name]?.[id]);
  if(hitEffect)invalidTechnique('levels.'+i+'.baseDamage','Poziom '+(i+1)+': efekt „'+effectList(passive).find(e=>e.id===hitEffect)?.label+'” wymaga obrażeń większych niż 0.');
  // W PvP kumulacja dłuższa niż przemiana nigdy by nie oddała obrażeń.
  if(name==='effects'&&l[name]?.counter?.rounds>l.durationRounds)invalidTechnique('levels.'+i+'.effects.counter.rounds','Poziom '+(i+1)+': kumulacja nie może trwać dłużej niż przemiana ('+l.durationRounds+' tur).');
  // Te same efekty na każdym poziomie, różnią się tylko wartości.
  if(Object.keys(l[name]??{}).sort().join()!==Object.keys(result[0][name]??{}).sort().join())invalidTechnique('levels.'+i+'.'+name,'Poziom '+(i+1)+': efekty muszą być te same na każdym poziomie.');
 });
 return result;
}
function validateValues(levels,fields,optional,extra){
 if(!Array.isArray(levels)||levels.length!==5)invalidTechnique('levels','Technika musi mieć dokładnie 5 poziomów.');
 return levels.map((l,i)=>{
  const at='levels.'+i;
  if(!l||typeof l!=='object'||Array.isArray(l))invalidTechnique(at,'Brak wartości poziomu '+(i+1)+'.');
  for(const key of Object.keys(l))if(!Object.hasOwn(fields,key)&&!extra.includes(key))invalidTechnique(at+'.'+key,'Nieznane pole poziomu: '+key+'.');
  for(const [key,[ok,hint]] of Object.entries(fields)){
   if(l[key]===undefined){if(!optional.has(key))invalidTechnique(at+'.'+key,'Poziom '+(i+1)+': uzupełnij pole ('+hint+').');continue;}
   if(!ok(l[key]))invalidTechnique(at+'.'+key,'Poziom '+(i+1)+': wymagana '+hint+'.');
  }
  if((l.costKi===undefined)===(l.costKiPct===undefined))invalidTechnique(at+'.costKi','Poziom '+(i+1)+': podaj koszt KI stały albo w % maks. KI.');
  return {...l};
 });
}
export const validateTransformationLevels=levels=>validateLevels(levels,formFields,optionalFields,effectKeys);
// Server-only technique catalog and ownership lookup.
export function validateTechniqueDefinition(data,id){
 if(!data||typeof data!=='object'||Array.isArray(data))invalidTechnique('id','Brak definicji techniki.');
 if(data.id!==id||typeof id!=='string'||!/^[a-z0-9][a-z0-9_.:-]{0,127}$/.test(id))invalidTechnique('id','Identyfikator: małe litery, cyfry oraz _ . : - (bez spacji).');
 if(typeof data.name!=='string'||!data.name.trim()||data.name.length>200)invalidTechnique('name','Podaj nazwę (do 200 znaków).');
 if(!Number.isSafeInteger(data.cost)||data.cost<0)invalidTechnique('cost','Koszt KI: liczba całkowita, 0 lub więcej.');
 if(!Number.isFinite(data.baseDamage)||data.baseDamage<0||data.baseDamage>Number.MAX_SAFE_INTEGER)invalidTechnique('baseDamage','Obrażenia: liczba 0 lub więcej.');
 const cooldownMs=data.cooldownMs===undefined?20000:data.cooldownMs;
 if(!Number.isSafeInteger(cooldownMs)||cooldownMs<0||cooldownMs>86400000)invalidTechnique('cooldownMs','Odnowienie na mapie: od 0 do 86400 sekund.');
 const cooldownRounds=data.cooldownRounds===undefined?undefined:data.cooldownRounds;
 if(cooldownRounds!==undefined&&(!Number.isSafeInteger(cooldownRounds)||cooldownRounds<0||cooldownRounds>100000))invalidTechnique('cooldownRounds','Odnowienie w turach: od 0 do 100000.');
 const upgrades=data.upgrades===undefined?undefined:validateTechniqueUpgrades(data.upgrades);
 // kind: 'active' (domyślnie) albo 'transformation' (pasywna przemiana z wyglądem formId).
 const kind=data.kind===undefined?'active':data.kind;
 if(!['active','transformation'].includes(kind))invalidTechnique('kind','Wybierz typ: Technika bojowa albo Przemiana.');
 if(kind==='transformation'?!transformationForms.some(f=>f.id===data.formId):data.formId!==undefined)invalidTechnique('formId','Wybierz wygląd przemiany.');
 // [43a] Forma z pulą bonusów: waluta to cząsteczka; mnożnik PvM formy pochodzi wtedy z puli.
 if(data.poolCurrency!==undefined&&(kind!=='transformation'||typeof data.poolCurrency!=='string'||!/^[a-z0-9-]{1,40}$/.test(data.poolCurrency)))invalidTechnique('poolCurrency','Waluta puli: identyfikator cząsteczki, tylko dla przemiany.');
 // [43b] Forma zastępuje inną przemianę; z form zastępujących tę samą postać ma najwyżej jedną.
 if(data.replaces!==undefined&&(kind!=='transformation'||typeof data.replaces!=='string'||!/^[a-z0-9][a-z0-9_.:-]{0,127}$/.test(data.replaces)||data.replaces===id))invalidTechnique('replaces','Zastępowana forma: identyfikator innej przemiany.');
 if(data.description!==undefined&&(typeof data.description!=='string'||data.description.length>600))invalidTechnique('description','Opis: najwyżej 600 znaków.');
 if(data.races!==undefined&&(!Array.isArray(data.races)||!data.races.length||new Set(data.races).size!==data.races.length||data.races.some(r=>!raceIds.includes(r))))invalidTechnique('races','Zaznacz co najmniej jedną rasę albo „wszystkie”.');
 if(data.singleTarget!==undefined&&typeof data.singleTarget!=='boolean')invalidTechnique('singleTarget','Wybierz, w ilu przeciwników trafia technika na mapie.');
 if(data.kiAttackFactor!==undefined&&!decimal(0,1e6)[0](data.kiAttackFactor))invalidTechnique('kiAttackFactor','Współczynnik KI: liczba 0 lub więcej.');
 const levels=kind==='transformation'?validateTransformationLevels(data.levels):data.levels===undefined?undefined:validateLevels(data.levels,activeFields,new Set([...optionalFields,'cooldownRounds']),{effects:false});
 const optional=Object.fromEntries(['description','races','singleTarget','kiAttackFactor','poolCurrency','replaces'].filter(k=>data[k]!==undefined).map(k=>[k,data[k]]));
 return {id,name:data.name,cost:data.cost,baseDamage:data.baseDamage,cooldownMs,...optional,...(kind==='transformation'?{kind,formId:data.formId}:{}),...(levels===undefined?{}:{levels}),...(cooldownRounds===undefined?{}:{cooldownRounds}),...(upgrades===undefined?{}:{upgrades})};
}
// Technika z wartościami poziomu postaci: cost / costKiPct, obrażenia, cooldown, czas, pociski.
export function techniqueAtLevel(t){
 const current=techniqueLevels(t)[Math.min(5,Math.max(1,t.level))-1];
 const {costKiPct,cooldownRounds,shots,singleTarget,kiAttackFactor,...base}=t;
 const cannon=t.id==='dzialo_ki';
 const resolved={...base,cost:current.costKi??0,...(current.costKiPct===undefined?{}:{costKiPct:current.costKiPct}),...(current.cooldownRounds===undefined?{}:{cooldownRounds:current.cooldownRounds}),
  singleTarget:singleTarget??cannon,...((kiAttackFactor??(cannon?legacyCannon.kiAttackFactor:undefined))===undefined?{}:{kiAttackFactor:kiAttackFactor??legacyCannon.kiAttackFactor})};
 if(t.kind==='transformation')return {...resolved,current};
 return {...resolved,baseDamage:current.baseDamage,cooldownMs:current.cooldownMs,durationRounds:current.durationRounds,...(current.shots===undefined?{}:{shots:current.shots}),...(current.effects===undefined?{}:{effects:current.effects})};
}
// Domyślnie tylko techniki aktywne (walka, układ, ulepszenia); przemiany pobiera się z { transformations: true }.
// all: obie rodzaje (układ walki PvP i ulepszanie). Techniki cudzej rasy są pomijane.
export async function loadOwnedTechniques(c,characterId,revisionId,{transformations=false,all=false}={}){
 const {rows}=await c.query("SELECT t.technique_id,t.level,t.from_book,d.data,ch.race_id,a.kind AS ascension FROM character_techniques t JOIN characters ch ON ch.id=t.character_id LEFT JOIN character_ascensions a ON a.character_id=t.character_id AND a.technique_id=t.technique_id LEFT JOIN content_definitions d ON d.revision_id=$2 AND d.kind='technique' AND d.definition_id=t.technique_id WHERE t.character_id=$1 ORDER BY t.technique_id",[characterId,revisionId]);
 const added=rows.filter(r=>!r.data);
 if(added.length){
  const definitions=await characterDefinitions(c,revisionId,'technique',added.map(r=>r.technique_id));
  for(const r of added)r.data=definitions.get(r.technique_id);
 }
 return ownedTechniques(rows,{transformations,all,raceId:rows[0]?.race_id});
}
// [b] Technika boska: dopisek w nazwie i znacznik, po którym walka liczy premię i boski atak.
const ascended=(t,kind)=>kind==='divine'&&t.kind!=='transformation'?{...t,divine:true,name:t.name+' (Boska)'}:t;
// Wiersze {technique_id,level,data,ascension} → techniki postaci rasy raceId.
/** @param {any[]} rows @param {{transformations?:boolean,all?:boolean,raceId?:string}} [options] */
export function ownedTechniques(rows,{transformations=false,all=false,raceId}={}){
 // [49] Technika z ksiąg działa niezależnie od rasy.
 const fromBook=new Set(rows.filter(r=>r.from_book).map(r=>r.technique_id));
 return rows.map(r=>ascended(techniqueAtLevel({...validateTechniqueDefinition(r.data,r.technique_id),level:r.level}),r.ascension))
  .filter(t=>(fromBook.has(t.id)||raceAllowed(t,raceId))&&(all||(t.kind==='transformation')===transformations));
}

export async function unlockQuestTechnique(c,{characterId,revisionId,techniqueId,amount}){
 if(amount!==1||typeof techniqueId!=='string')throw Error('quest_reward_unsupported');
 const {rows:[def]}=await c.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='technique' AND definition_id=$2",[revisionId,techniqueId]);
 let technique;try{technique=/** @type {any} */(validateTechniqueDefinition(def?.data,techniqueId));}catch{throw Error('quest_reward_unsupported');}
 if(techniqueRaces(technique)){
  const {rows:[hero]}=await c.query('SELECT race_id FROM characters WHERE id=$1',[characterId]);
  if(!raceAllowed(technique,hero?.race_id))return {techniqueId,unlocked:false};
 }
 // Forma zastąpiona nie wraca, a druga z pary zastępującej tę samą formę jest wykluczona.
 // Według opublikowanej treści: rewizja starego questa może nie znać nowych form.
 const {rows:[excluded]}=await c.query("SELECT 1 FROM character_techniques t JOIN content_definitions d ON d.kind='technique' AND d.definition_id=t.technique_id JOIN content_revisions r ON r.id=d.revision_id AND r.status='published' WHERE t.character_id=$1 AND t.technique_id<>$2 AND (d.data->>'replaces'=$2 OR d.data->>'replaces'=$3)",[characterId,techniqueId,technique.replaces??null]);
 if(excluded)return {techniqueId,unlocked:false};
 const result=await c.query('INSERT INTO character_techniques(character_id,technique_id,level) VALUES($1,$2,1) ON CONFLICT(character_id,technique_id) DO NOTHING',[characterId,techniqueId]);
 if(result.rowCount===1&&technique.replaces){
  await c.query('DELETE FROM character_techniques WHERE character_id=$1 AND technique_id=$2',[characterId,technique.replaces]);
  await c.query('DELETE FROM character_transformation_state WHERE character_id=$1 AND technique_id=$2',[characterId,technique.replaces]);
  // W zapisanym układzie walki nowa forma wchodzi w miejsce zastąpionej.
  await c.query('UPDATE character_combat_layouts SET moves=(SELECT jsonb_agg(CASE WHEN m=to_jsonb($2::text) THEN to_jsonb($3::text) ELSE m END ORDER BY n) FROM jsonb_array_elements(moves) WITH ORDINALITY AS x(m,n)),updated_at=now() WHERE character_id=$1 AND moves ? $2',[characterId,'tech:'+technique.replaces,'tech:'+techniqueId]);
 }
 return {techniqueId,unlocked:result.rowCount===1};
}
