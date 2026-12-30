// Tryb ręczny Wieży [52a]: zręcznościowe tylko sterowanie. Ciosy, techniki, unik i obrażenia liczy
// ten sam kod co walki na mapie (world-attacks.ts); tu jest wyłącznie ruch, zapowiedź ataku i odskok.
import {heroWorldAttack,enemyWorldAttack,enemyWorldTurn} from '../../dist/domain/world-attacks.js';
import {applyRegeneration,tickBleed} from '../../dist/domain/world-effects.js';
import {enemyInterval,heroInterval} from '../../dist/domain/world-clock.js';
import {startEffects,hpPrice,hurt,payUpkeep,endReleaseDamage} from '../../dist/domain/turn.js';

export const manualTowerTickMs=25;
// Bity jednego ticku; techniki 1–4 to 8, 16, 32 i 64.
export const manualTowerInput={walk:1,attack:2,dodge:4,technique:8,form:128};
export const telegraphMs=800,dodgeMs=450,dodgeCooldownMs=1500;
export const manualTowerGate=565;
const meleeRange=48,techniqueRange=160,walkSpeed=112,approachSpeed=80,dodgeStep=28,standoff=38;

// Koszty form: dla nich „mocniejsze” znaczy mniejsze.
const penalties=['vulnerable','kiUpkeep','hpCost'];
const power=(key,e)=>Object.entries(e).reduce((all,[k,v])=>typeof v==='number'&&!(key==='counter'&&k==='rounds')?all*v:all,1);
// Przemiana spod 5 nie może osłabić włączonej formy PvM: przy tym samym efekcie zostaje korzystniejszy wpis.
export function mergeEffects(own,fx){
 const out={...own};
 for(const [key,value] of Object.entries(fx)){
  const old=out[key];
  if(!old||(penalties.includes(key)?power(key,value)<power(key,old):power(key,value)>power(key,old)))out[key]=value;
 }
 return out;
}

/** @returns {any} */
export const initialManualTower=floors=>({v:2,tick:0,phase:'running',floor:0,floors,position:0,heroAt:0,dodgeUntil:0,dodgeAt:0,nextRegen:0,
 slots:null,charge:null,form:null,formOption:null,formAt:0,formUses:0,foes:[]});

// Strażnicy stoją w szeregu, dowódca (ostatni) przy bramie.
export function placeFloor(s,foes){
 // Zapłacone ładowanie przechodzi na następne piętro razem z hero.charge.
 s.position=0;
 const guards=foes.length-1;
 s.foes=foes.map((foe,i)=>({...foe,z:i<guards?115+i*380/guards:495,strikeAt:null,attackAt:null}));
}

const living=s=>s.foes.filter(foe=>foe.hp>0);
const within=(s,range)=>living(s).filter(foe=>foe.z-s.position<=range);
const interval=(hero,at,clock)=>heroInterval(hero.speed+(hero.absorbed?.speed??0),hero.attackSpeedPct,at<hero.greenUntil,clock);
export const techniqueCost=(option,maxKi)=>option.costKiPct?Math.round(maxKi*option.costKiPct/100):option.cost??0;

const dropShield=(s,hero)=>{if(s.formOption.effects?.shield)hero.shield=Math.min(hero.shield??0,s.formShield??0);};
// Koniec formy w trakcie walki; zwraca obrażenia oddane przeciwnikowi (endRelease).
function endForm(s,hero,ctx){
 const release=endReleaseDamage(hero.formDamage??0,s.formOption.effects),target=living(s)[0];
 s.form=null;hero.formDamage=undefined;ctx.applyForm(null);dropShield(s,hero);
 return release>0&&hero.hp>0&&target?hurt(target,release):0;
}
// Tura z włączoną formą, jak w resolveTurn: koszt utrzymania, potem premia rosnąca (liczy ją applyForm).
function formTurn(s,hero,ctx){
 if(!s.form)return 0;
 if(payUpkeep(hero,s.formOption.effects)===null)return endForm(s,hero,ctx);
 s.form.turns--;ctx.applyForm(s.form);
 return 0;
}
// Przerwana walka: HP wraca do skali bez formy, inaczej przerwanie by leczyło.
export function dropTowerForm(s,hero){
 if(!s.form)return;
 const grow=1+(s.formOption.effects?.maxHp?.pct??0)/100;
 hero.hp/=grow;hero.maxHp/=grow;dropShield(s,hero);s.form=null;hero.formDamage=undefined;
}

// Jedna tura postaci. def=null to zwykły atak; heroWorldAttack sam liczy obrażenia, KI, efekty i ładowanie.
function strike(s,hero,def,targets,ctx){
 // Ładująca się technika nie może przepaść ani odliczać przez inne ciosy.
 const held=s.charge&&def?.id!==s.charge.id?hero.charge:undefined;
 if(held)hero.charge=undefined;
 hero.techniqueId=def?.id;hero.waveDefinition=def;hero.waveEnabled=!!def;hero.nextWaveAt=ctx.at;
 const result=heroWorldAttack(ctx.combat,ctx.techniques,hero,targets,ctx.at,ctx.outgoing,ctx.random,
  {boss:false,storySoldier:false,guardian:false,noSkills:!!def,...ctx.statusRules&&{statusRules:ctx.statusRules},enemyAttack:e=>ctx.incoming(e).attack});
 if(held)hero.charge=held;
 return result;
}

function heroAction(s,hero,input,ctx){
 const at=ctx.at,target=living(s)[0];
 if(!target||at<s.heroAt)return 0;
 const distance=target.z-s.position;
 // Jedna tura postaci z ciosem lub techniką; released to obrażenia z końca formy.
 const act=(def,targets,after)=>{
  let dealt=formTurn(s,hero,ctx);
  const alive=targets.filter(foe=>foe.hp>0);
  const result=strike(s,hero,def,alive,ctx);
  after?.(result);
  s.heroAt=at+interval(hero,at,ctx.clock);
  dealt+=result.results.reduce((sum,hit)=>sum+hit.actual,0)+(result.counter?.damage??0);
  if(s.form&&s.form.turns<=0)dealt+=endForm(s,hero,ctx);
  return dealt;
 };
 if(s.charge&&at>=s.charge.at){
  if(distance>techniqueRange)return 0;
  const {slot,id}=s.charge,def=ctx.slots[slot];
  s.charge=null;
  if(!def){hero.charge=undefined;return 0;}
  hero.charge={turns:1,id};
  return act(def,within(s,techniqueRange));
 }
 const form=ctx.formOption;
 if(input&manualTowerInput.form&&form&&!s.form&&at>=s.formAt){
  // Koszty i korzyści jak w walkach turowych: każde kolejne użycie mnoży je przez backlash.
  const factor=Math.pow(form.backlash,s.formUses),cost=Math.round(form.costKi*factor);
  if(hero.ki>=cost){
   hero.ki-=cost;hero.hp-=hpPrice(hero.hp,Math.min(95,form.costHpPct*factor));s.formUses++;
   s.formAt=at+(form.cooldownRounds+1)*interval(hero,at,ctx.clock);
   s.form={turns:form.durationTurns,total:form.durationTurns,damagePct:form.damagePct*factor};
   s.formShield=hero.shield??0;hero.formDamage=undefined;
   ctx.applyForm(s.form);
   // Tarcza i kumulacja działają od razu; nie zastępują mocniejszych z formy PvM.
   const fx=form.effects;
   if(fx?.shield)hero.shield=Math.max(s.formShield,(hero.maxHp*fx.shield.pct)/100);
   if(fx?.counter&&hero.passive?.counter===fx.counter)startEffects(hero,{counter:fx.counter});
   s.heroAt=at+interval(hero,at,ctx.clock);
   return 0;
  }
 }
 for(let slot=0;slot<4;slot++){
  if(!(input&manualTowerInput.technique<<slot))continue;
  const def=ctx.slots[slot],saved=s.slots[slot];
  // Jedno ładowanie naraz, jak w walkach turowych.
  if(!def||at<saved.readyAt||hero.ki<def.cost||s.charge&&(s.charge.id===def.id||def.effects?.charge)||distance>techniqueRange)continue;
  return act(def,within(s,techniqueRange),result=>{
   // Zbieranie energii nie płaci i nie odnawia techniki.
   if(result.action!=='gather')saved.readyAt=hero.nextWaveAt;
   if(result.action==='charge')s.charge={slot,id:def.id,at:at+def.effects.charge.turns*interval(hero,at,ctx.clock)};
  });
 }
 if(input&manualTowerInput.attack&&distance<=meleeRange)return act(null,[target]);
 return 0;
}

// Przeciwnik przy postaci najpierw pokazuje zamach (telegraphMs), potem uderza: odskok w tym czasie chroni.
function enemyAction(s,hero,ctx){
 const at=ctx.at,foe=living(s)[0];
 // Rozpoczęty zamach kończy się także po odskoku poza zasięg: wtedy chybia.
 if(!foe||foe.strikeAt===null&&foe.z-s.position>meleeRange)return 0;
 const every=Math.max(telegraphMs+200,enemyInterval(Math.max(0,foe.speed-(foe.fx?.absorbed?.speed??0)),false,ctx.clock));
 foe.attackAt??=at+telegraphMs;
 if(foe.strikeAt===null){
  if(at>=foe.attackAt){foe.strikeAt=at+telegraphMs;foe.attackAt=at+every;}
  return 0;
 }
 if(at<foe.strikeAt)return 0;
 foe.strikeAt=null;
 const turn=enemyWorldTurn(foe);
 if(foe.hp<=0||turn.stunned||foe.stunnedUntil>at||at<s.dodgeUntil||foe.z-s.position>meleeRange)return 0;
 const before=hero.hp,input=ctx.incoming(foe);
 enemyWorldAttack(ctx.combat,hero,{...input,attack:input.attack*(1-turn.weaken/100)},ctx.random,
  {boss:false,monsterReductionPct:ctx.monsterReductionPct,bossReductionPct:ctx.bossReductionPct,special:false,lost:foe.fx?.absorbed});
 const taken=Math.max(0,before-hero.hp);
 // Trafienie przerywa ładowanie (KI i odnowienie przepadają).
 if(taken>0&&s.charge){s.charge=null;hero.charge=undefined;}
 return taken;
}

// Jeden tick. ctx.at to czas tego ticku; zwraca pokonanych oraz zadane i otrzymane obrażenia.
export function advanceManualTower(s,hero,input,ctx){
 /** @type {{defeated:any[],dealt:number,taken:number}} */
 const out={defeated:[],dealt:0,taken:0};
 if(s.phase!=='running')return out;
 const at=ctx.at;
 s.tick++;
 if(at>=s.nextRegen){if(s.nextRegen)applyRegeneration(hero,ctx.regen);s.nextRegen=at+ctx.clock.regenMs;}
 for(const foe of s.foes)out.dealt+=tickBleed(foe,at,ctx.statusRules);
 if(input&manualTowerInput.dodge&&at>=s.dodgeAt){s.dodgeUntil=at+dodgeMs;s.dodgeAt=at+dodgeCooldownMs;s.position=Math.max(0,s.position-dodgeStep);}
 out.dealt+=heroAction(s,hero,input,ctx);
 const target=living(s)[0],goal=target?target.z-standoff:manualTowerGate;
 if(input&manualTowerInput.walk&&at>=s.dodgeUntil&&s.position<goal)s.position=Math.min(goal,s.position+walkSpeed*manualTowerTickMs/1000);
 // Wróg w zasięgu technik podchodzi, zamiast stać bezczynnie poza zasięgiem własnego ciosu.
 if(target&&target.hp>0&&target.strikeAt===null&&!(target.stunnedUntil>at)){
  const gap=target.z-s.position;
  if(gap>standoff&&gap<=techniqueRange)target.z=Math.max(s.position+standoff,target.z-approachSpeed*manualTowerTickMs/1000);
 }
 out.taken=enemyAction(s,hero,ctx);
 for(const foe of s.foes)if(foe.hp<=0&&!foe.rewarded){foe.rewarded=true;out.defeated.push(foe);}
 if(hero.hp<=0){s.phase='loss';return out;}
 if(!living(s).length&&s.position>=manualTowerGate){
  const next=ctx.nextFloor(s.floor+1,at);
  if(!next)s.phase='win';
  else{
   hero.hp=Math.min(hero.maxHp,hero.hp+hero.maxHp*.25);hero.ki=Math.min(hero.maxKi,hero.ki+hero.maxKi*.25);
   s.floor++;placeFloor(s,next);
  }
 }
 return out;
}

export function manualTowerView(s,at){
 const left=time=>Math.max(0,(time??0)-at);
 return {tick:s.tick,floor:s.floor+1,floors:s.floors,position:s.position,heroMs:left(s.heroAt),dodgeMs:left(s.dodgeAt),dodging:left(s.dodgeUntil)>0,
  slots:s.slots?.map(slot=>({id:slot.id,name:slot.name,cost:slot.cost,readyMs:left(slot.readyAt)}))??null,
  charge:s.charge?{slot:s.charge.slot,ms:left(s.charge.at)}:null,
  form:s.formOption?{id:s.formOption.id,name:s.formOption.name,cost:Math.round(s.formOption.costKi*Math.pow(s.formOption.backlash??1,s.formUses)),turns:s.form?.turns??0,readyMs:left(s.formAt)}:null,
  foes:s.foes.map(({z,name,level,hp,max,dungeonCommander,strikeAt})=>({z,name,level,hp,max,boss:!!dungeonCommander,windupMs:strikeAt===null?null:left(strikeAt)}))};
}
