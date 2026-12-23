// Cząsteczki (Zenkai, Kaio…) to liczniki postaci, nie przedmioty: dropią w łupach jako wpisy „particle:<id>”, nie trafiają do plecaka.
// Definicje (nazwa, grafika, czy widać je na pulpicie) ustawia się w kreatorze: combat_rules „particles”.
import {revisionContent,revisionDefinitions} from '../content/content-cache.mjs';
import {techniqueUpgradeSteps} from './technique-upgrade-rules.mjs';
export const particlePrefix='particle:';
export const isParticleDrop=itemId=>typeof itemId==='string'&&itemId.startsWith(particlePrefix);
export const particleIdOf=itemId=>itemId.slice(particlePrefix.length);
export function validateParticleRules(data){
 const fail=()=>{throw Error('invalid_content_definition');};
 if(!data||typeof data!=='object'||Array.isArray(data)||Object.keys(data).some(k=>k!=='particles')||!Array.isArray(data.particles)||data.particles.length>60)fail();
 const ids=new Set();
 for(const p of data.particles){
  if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).some(k=>!['id','name','image','visible','unlockedBy'].includes(k)))fail();
  if(typeof p.id!=='string'||!/^[a-z0-9-]{1,40}$/.test(p.id)||ids.has(p.id))fail();
  ids.add(p.id);
  if(typeof p.name!=='string'||!p.name.trim()||p.name.length>60||typeof p.visible!=='boolean')fail();
  // unlockedBy: id techniki, która też otwiera cząsteczkę (obok technik mających ją w wymaganiach ulepszeń).
  if(p.unlockedBy!==undefined&&(typeof p.unlockedBy!=='string'||!/^[a-z0-9][a-z0-9_.:-]{0,127}$/.test(p.unlockedBy)))fail();
  if(p.image!==undefined&&(typeof p.image!=='string'||p.image.length>200||!/^assets\/[A-Za-z0-9_./-]+$/.test(p.image)||p.image.includes('..')))fail();
 }
 return data;
}
export function loadParticleDefs(c,revisionId){
 return revisionContent(c,revisionId,'particles',()=>readParticleDefs(c,revisionId));
}
async function readParticleDefs(c,revisionId){
 const {rows:[r]}=await c.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='combat_rules' AND definition_id='particles'",[revisionId]);
 try{return new Map((r?validateParticleRules(r.data).particles:[]).map(p=>[p.id,p]));}catch{return new Map();}
}
export async function addParticles(c,characterId,particleId,amount){
 const add=BigInt(amount);if(add<=0n)return;
 await c.query('INSERT INTO character_particles(character_id,particle_id,amount) VALUES($1,$2,$3) ON CONFLICT(character_id,particle_id) DO UPDATE SET amount=character_particles.amount+EXCLUDED.amount',[characterId,particleId,add.toString()]);
}
// Cząsteczki, które postać zbiera: wymagane do ulepszenia posiadanej techniki, waluta puli jej formy (albo unlockedBy).
// Kto już ma licznik, zbiera dalej, więc nikomu nic nie znika.
export async function collectedParticles(c,characterId,revisionId){
 const {rows:techniques}=await c.query('SELECT technique_id FROM character_techniques WHERE character_id=$1',[characterId]);
 const owned=new Set(techniques.map(r=>r.technique_id));
 const {rows:counters}=await c.query('SELECT particle_id FROM character_particles WHERE character_id=$1',[characterId]);
 const ids=new Set(counters.map(r=>r.particle_id));
 for(const t of (await revisionDefinitions(c,revisionId,'technique',[...owned])).values()){
  if(t.poolCurrency)ids.add(t.poolCurrency);
  for(const step of techniqueUpgradeSteps(t))for(const id of Object.keys(step.particles??{}))ids.add(id);
 }
 for(const def of (await loadParticleDefs(c,revisionId)).values())if(def.unlockedBy&&owned.has(def.unlockedBy))ids.add(def.id);
 return ids;
}
// [43a] Bonus puli „Szansa dropu cząsteczek”: względnie podnosi szansę każdego wiersza z cząsteczką.
export const boostParticleRows=(rows,pct)=>pct&&rows?rows.map(r=>isParticleDrop(r.itemId)?{...r,chancePct:Math.min(100,r.chancePct*(1+pct/100))}:r):rows;
// Wszystkie zdefiniowane cząsteczki z ilościami postaci (visible = pokazuj na pulpicie i w technikach).
export async function characterParticles(c,characterId,revisionId){
 const defs=await loadParticleDefs(c,revisionId);
 const {rows}=await c.query('SELECT particle_id,amount::text AS amount FROM character_particles WHERE character_id=$1',[characterId]);
 const own=new Map(rows.map(r=>[r.particle_id,r.amount])),collected=await collectedParticles(c,characterId,revisionId);
 return [...defs.values()].map(p=>({id:p.id,name:p.name,image:p.image??null,visible:p.visible||collected.has(p.id),amount:own.get(p.id)??'0'}));
}
// Szansa na podwójny i potrójny drop dotyczy tylko cząsteczek (osobne losowanie, potrójny ma pierwszeństwo).
export function applyParticleBonus(drops,doublePct,triplePct,random){
 for(const d of drops){
  if(!isParticleDrop(d.itemId))continue;
  if(random()*100<triplePct)d.quantity*=3;else if(random()*100<doublePct)d.quantity*=2;
 }
 return drops;
}
