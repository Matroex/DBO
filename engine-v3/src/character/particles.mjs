// Cząsteczki (Zenkai, Kaio…) to liczniki postaci, nie przedmioty: dropią w łupach jako wpisy „particle:<id>”, nie trafiają do plecaka.
// Definicje (nazwa, grafika, czy widać je na pulpicie) ustawia się w kreatorze: combat_rules „particles”.
export const particlePrefix='particle:';
export const isParticleDrop=itemId=>typeof itemId==='string'&&itemId.startsWith(particlePrefix);
export const particleIdOf=itemId=>itemId.slice(particlePrefix.length);
export function validateParticleRules(data){
 const fail=()=>{throw Error('invalid_content_definition');};
 if(!data||typeof data!=='object'||Array.isArray(data)||Object.keys(data).some(k=>k!=='particles')||!Array.isArray(data.particles)||data.particles.length>60)fail();
 const ids=new Set();
 for(const p of data.particles){
  if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).some(k=>!['id','name','image','visible'].includes(k)))fail();
  if(typeof p.id!=='string'||!/^[a-z0-9-]{1,40}$/.test(p.id)||ids.has(p.id))fail();
  ids.add(p.id);
  if(typeof p.name!=='string'||!p.name.trim()||p.name.length>60||typeof p.visible!=='boolean')fail();
  if(p.image!==undefined&&(typeof p.image!=='string'||p.image.length>200||!/^assets\/[A-Za-z0-9_./-]+$/.test(p.image)||p.image.includes('..')))fail();
 }
 return data;
}
export async function loadParticleDefs(c,revisionId){
 const {rows:[r]}=await c.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='combat_rules' AND definition_id='particles'",[revisionId]);
 try{return new Map((r?validateParticleRules(r.data).particles:[]).map(p=>[p.id,p]));}catch{return new Map();}
}
export async function addParticles(c,characterId,particleId,amount){
 const add=BigInt(amount);if(add<=0n)return;
 await c.query('INSERT INTO character_particles(character_id,particle_id,amount) VALUES($1,$2,$3) ON CONFLICT(character_id,particle_id) DO UPDATE SET amount=character_particles.amount+EXCLUDED.amount',[characterId,particleId,add.toString()]);
}
// Wszystkie zdefiniowane cząsteczki z ilościami postaci (visible = pokazuj na pulpicie i w technikach).
export async function characterParticles(c,characterId,revisionId){
 const defs=await loadParticleDefs(c,revisionId);
 const {rows}=await c.query('SELECT particle_id,amount::text AS amount FROM character_particles WHERE character_id=$1',[characterId]);
 const own=new Map(rows.map(r=>[r.particle_id,r.amount]));
 return [...defs.values()].map(p=>({id:p.id,name:p.name,image:p.image??null,visible:p.visible,amount:own.get(p.id)??'0'}));
}
// Szansa na podwójny i potrójny drop dotyczy tylko cząsteczek (osobne losowanie, potrójny ma pierwszeństwo).
export function applyParticleBonus(drops,doublePct,triplePct,random){
 for(const d of drops){
  if(!isParticleDrop(d.itemId))continue;
  if(random()*100<triplePct)d.quantity*=3;else if(random()*100<doublePct)d.quantity*=2;
 }
 return drops;
}
