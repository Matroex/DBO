import {bootUtilities} from '../inventory/pvp-boots.mjs';
import {timedBonuses} from './timed-bonuses.mjs';
import {settleSpiritJob} from './spirit-session.mjs';
import {loadPlayerSnapshot} from '../battle/player-snapshot.mjs';
import {restoreVitals} from './current-vitals.mjs';
import {applyIdleRegeneration} from './vitals-regen.mjs';
const pattern=/^\/api\/v1\/characters\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/combat-stats$/i;
const reply=(status,body)=>({status,body});
// Dodatkowe wiersze ekranu Statystyki z głównej wersji gry (DBI_STAT_GROUPS):
// wartość bazowa postaci + suma z założonego wyposażenia, jak w renderCharacterStatistics.
export function statisticsExtras(p){
 const num=v=>{const n=Number(v);return Number.isFinite(n)?n:null;};
 const first=(obj,keys)=>{for(const k of keys){const n=num(obj?.[k]);if(n!==null)return n;}return 0;};
 const total=(...keys)=>first(p.stats,keys)+(p.equipment??[]).reduce((n,i)=>n+first(i,keys),0);
 const attrs=Object.values(p.attributes??{}).map(Number).filter(Number.isFinite);
 const techMin=total('techniqueAttackMin'),techMax=total('techniqueAttackMax'),techFixed=total('techniqueAttack','techniquePower');
 const averagePct=total('averageDamagePct')+(num(p.guild?.damagePct)??0);
 return {
  power:Math.round(attrs.reduce((a,b)=>a+b,0)),
  attackSpeedPct:total('attackSpeedPct','attackSpeed')+(num(p.questBonuses?.attackSpeedPct)??0),
  moveSpeedPct:total('moveSpeedPct','moveSpeed'),
  techniqueAttack:techMin||techMax?{min:techMin+techFixed,max:techMax+techFixed}:techFixed?{fixed:techFixed}:null,
  averageAttackDamage:p.attack?Number((p.attack.min*(1+averagePct/100)).toFixed(2)):null,
  criticalDamageReduction:total('criticalDamageReduction'),
  stunResistance:total('stunResistance','faintResistance'),
  ...p.reductions&&{reductions:p.reductions},
  passive:{expBonusPct:total('expBonusPct','experienceBonusPct'),doubleMobDropChance:total('doubleMobDropChance'),particleDoubleChancePct:total('particleDoubleChancePct'),particleTripleChancePct:total('particleTripleChancePct'),doubleBossRewardsChance:total('doubleBossRewardsChance'),
   battleGoldBonusPct:total('goldBonusPct','battleGoldBonusPct'),monsterDamageReductionPct:total('monsterDamageReductionPct'),trainingBaseBonusPercent:total('trainingBaseBonusPercent'),
   upgradeChancePct:total('upgradeChancePct'),spiritualPointChancePct:total('spiritualPointChancePct')}
 };
}
export function combatStatsHandler(auth,pool,{loadSnapshot=loadPlayerSnapshot,restore=restoreVitals,idleRegen=applyIdleRegeneration}={}){
 return async(req,path)=>{
  const id=pattern.exec(path)?.[1];if(!id)return null;
  if(req.method!=='GET')return {...reply(405,{error:'method_not_allowed'}),headers:{Allow:'GET'}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;if(!account)return reply(401,{error:'unauthorized'});
  const c=await pool.connect();
  try{
   // Blokada postaci tylko, gdy odczyt może coś zapisać (sesja ducha albo regeneracja poza walką): w walce nie wstrzymuje rozliczenia.
   await c.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
   const {rows:[hero]}=await c.query("SELECT EXISTS(SELECT 1 FROM training_jobs t WHERE t.character_id=c.id AND t.kind='spirit' AND t.status='active') OR NOT EXISTS(SELECT 1 FROM active_world_battles b WHERE b.character_id=c.id AND b.status='running') AS writes FROM characters c WHERE c.id=$1 AND c.account_id=$2",[id,account.id]);
   if(!hero){await c.query('ROLLBACK');return reply(404,{error:'not_found'});}
   if(hero.writes){
    await c.query('COMMIT');await c.query('BEGIN');
    const own=await c.query('SELECT id FROM characters WHERE id=$1 AND account_id=$2 FOR UPDATE',[id,account.id]);
    if(!own.rowCount){await c.query('ROLLBACK');return reply(404,{error:'not_found'});}
    await settleSpiritJob(c,id);
   }
   const {rows:[revision]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
   if(!revision)throw Error('missing_content');
   const p=await loadSnapshot(c,id,revision.id);
   const vitals={hp:p.maxHp,ki:p.maxKi,maxHp:p.maxHp,maxKi:p.maxKi};
   await restore(c,id,vitals);
   await idleRegen(c,id,revision.id,p,vitals);
   const boots=await bootUtilities(c,id,revision.id);
   const extras=statisticsExtras(p);
   // Ekran pokazuje zestaw PvM, a większość redukcji jest na przedmiotach PvP.
   const pvp=(await loadSnapshot(c,id,revision.id,{mode:'pvp'})).reductions;
   if(pvp)extras.pvpReductions=pvp;
   extras.passive.upgradeChancePct+=boots.smith??0;
   extras.passive.trainingBaseBonusPercent+=boots.base??0;
   if(boots.result)extras.passive.trainingResultPct=boots.result;
   const timed=await timedBonuses(c,id,revision.id,p.transformation);
   await c.query('COMMIT');
   return reply(200,{timed,attributes:{...p.attributes,...(p.stats?.divineKi?{divineKi:p.stats.divineKi}:{})},attack:p.attack,armor:p.armor,vitals,bonuses:p.bonuses??{},extras});
  }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 };
}
