import {canPlaceCombatMove} from '../client/combat-placement.mjs';
const activeSkills={ogluszenie:'stun',bron:'guard',uderzenie:'kiStrike',krwawe:'bleed'};
const validMode=mode=>{if(!['story','pvp'].includes(mode))throw Error('invalid_combat_mode');};
export function validateCombatLayout(moves){
 if(!Array.isArray(moves)||moves.length!==21)throw Error('invalid_combat_layout');
 return Array.from(moves,m=>{
  if(m===null||m==='normal')return null;
  if(typeof m!=='string'||!( /^(?:tech|gather):[a-z0-9][a-z0-9_.:-]{0,127}$/.test(m)||/^tree:(?:zap|drain|overload|wave|regen|charge|crush|daze|rage|strike|confuse|perfect|mirror|stance|paralyze)$/.test(m)||m.startsWith('skill:')&&Object.hasOwn(activeSkills,m.slice(6))))throw Error('invalid_combat_layout');
  return m;
 });
}
const techniqueIds=owned=>new Set([...owned.map(t=>'tech:'+t.id),...owned.filter(t=>t.effects?.gather).map(t=>'gather:'+t.id)]);
const isLocked=(m,ids)=>/^(?:tech|gather):/.test(m??'')&&!ids.has(m);
// Zapisana technika, której postać już nie może użyć (np. GM ograniczył rasy), staje się zwykłym atakiem.
export function dropLockedTechniques(moves,owned){
 const ids=techniqueIds(owned);
 return moves.map(m=>isLocked(m,ids)?null:m);
}
export function resolveCombatLayout(moves,ranks,owned){
 const ids=techniqueIds(owned);
 return validateCombatLayout(moves).map(m=>{
  if(m===null)return {kind:'normal'};
  // [T-009] Umiejętność drzewka; bez kupionego węzła silnik robi z niej zwykły atak.
  if(m.startsWith('tree:'))return {kind:'tree',id:m.slice(5)};
  if(!m.startsWith('skill:')){
   if(isLocked(m,ids))throw Error('technique_locked');
   const [prefix,...rest]=m.split(':');
   return {kind:prefix==='gather'?'gather':'technique',id:rest.join(':')};
  }
  const id=m.slice(6),rank=Number(ranks[id]??0);
  if(!Number.isSafeInteger(rank)||rank<1||rank>10)throw Error('skill_locked');
  return {kind:activeSkills[id],rank};
 });
}
export async function readCombatLayout(c,id,mode){
 validMode(mode);
 const {rows}=await c.query('SELECT moves FROM character_combat_layouts WHERE character_id=$1 AND mode=$2',[id,mode]);
 return rows[0]?validateCombatLayout(rows[0].moves):Array(21).fill(null);
}
export async function loadCombatLayoutMoves(c,id,revisionId,mode){
 const moves=await readCombatLayout(c,id,mode);
 const ranks=Object.fromEntries((await c.query('SELECT skill_id,level FROM character_skills WHERE character_id=$1',[id])).rows.map(r=>[r.skill_id,r.level]));
 const {loadOwnedTechniques}=await import('../character/technique-catalog.mjs');
 // Przemiany (Kaioken) są ruchami tylko w układzie PvP.
 const owned=await loadOwnedTechniques(c,id,revisionId,{all:mode==='pvp'});
 return resolveCombatLayout(dropLockedTechniques(moves,owned),ranks,owned);
}
// Caller must authorize character and own transaction.
export async function saveCombatLayout(c,id,revisionId,mode,input){
 validMode(mode);const moves=validateCombatLayout(input);
 const lock=await c.query('SELECT id FROM characters WHERE id=$1 FOR UPDATE',[id]);if(!lock.rowCount)throw Error('Character missing');
 const ranks=Object.fromEntries((await c.query('SELECT skill_id,level FROM character_skills WHERE character_id=$1',[id])).rows.map(r=>[r.skill_id,r.level]));
 const {loadOwnedTechniques}=await import('../character/technique-catalog.mjs');
 const techniques=await loadOwnedTechniques(c,id,revisionId,{all:mode==='pvp'});
 resolveCombatLayout(dropLockedTechniques(moves,techniques),ranks,techniques);
 const previous=await readCombatLayout(c,id,mode),ids=techniqueIds(techniques);
 // Odrzucamy tylko nowo wstawiane; to, co już leży w układzie, nie blokuje zapisu.
 if(moves.some((action,i)=>action!==previous[i]&&isLocked(action,ids)))throw Error('technique_locked');
 if(moves.some((action,i)=>action!==previous[i]&&!canPlaceCombatMove(moves,i,action,techniques)))throw Error('invalid_combat_layout');
 await c.query('INSERT INTO character_combat_layouts(character_id,mode,moves) VALUES($1,$2,$3::jsonb) ON CONFLICT(character_id,mode) DO UPDATE SET moves=excluded.moves,updated_at=now()',[id,mode,JSON.stringify(moves)]);
 return moves;
}
