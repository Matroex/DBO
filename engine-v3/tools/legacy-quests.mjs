import {validatePickup} from '../src/content/map-pickups.mjs';
// Exact mappings from js/world.js and migrations 045, 046, 047, 048.
export const questKeys={
 lagoon:'dboidle_quest_laguna_v1_',belt:'dboidle_quest_laguna_belt_v1_',transfer:'dboidle_quest_turtle_island_v1_',
 krillin:'dboidle_quest_island_krillin_v1_',students:'dboidle_quest_island_students_v1_',master:'dboidle_quest_master_krillin_v1_',camp:'dboidle_quest_master_camp_v1_',
 forestRoshi:'dboidle_forest_roshi_v1_',forestBulma:'dboidle_forest_bulma_v1_',wanderer:'dboidle_mountain_wanderer_v1_',woodcutter:'dboidle_central_woodcutter_v1_',
 father:'dboidle_central_lost_father_v1_',fisherman:'dboidle_central_fisherman_v1_',tower:'dboidle_high_tower_journey_v1_',north:'dboidle_north_journey_v1_',hunt:'dboidle_north_hunt_v1_',town:'dboidle_town_journey_v1_',treasures:'dboidle_town_treasures_v1_',
 mountain:'dboidle_mountain_roshi_v1_',stadium:'dboidle_stadium_tournament_v1_',editor:'dboidle_gm_quest_v1_',editorPickups:'dboidle_gm_pickup_v1_'
};
const fail=()=>{throw Error('legacy_quest_mapping_invalid');};
const require=(ok)=>{if(!ok)fail();};
function read(save,key,fields,defaultValue){
 if(!Object.hasOwn(save,key))return defaultValue;
 let x;try{if(typeof save[key]!=='string')fail();x=JSON.parse(save[key]);}catch{fail();}
 require(x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).every(k=>fields.includes(k)));return x;
}
function state(save,key,states){
 const x=read(save,key,['state'],{state:'available'});require(states.includes(x.state));return x.state;
}
function phase(save,key,states){
 const x=save[key]??'available';require(states.includes(x));return x;
}
function kills(save,key,max){
 const x=read(save,key,['state','kills'],{state:'available',kills:0});
 require(['available','accepted','completed'].includes(x.state)&&Number.isInteger(x.kills)&&x.kills>=0&&x.kills<=max);
 require(x.state!=='available'||x.kills===0);require(x.state!=='completed'||x.kills===max);
 return x;
}
export function legacyQuests(save,definitions,progress){
 const catalog=new Map(definitions.filter(d=>d.kind==='quest').map(d=>[d.id,d.data]));
 const result=[];
 function add(id,index,shape,counters={},force=false){
  if(index===0&&!force)return;
  const q=catalog.get(id);
  // Do not infer stage equivalence for edited or unrecognized requirement sequences.
  require(q?.steps?.length===shape.length&&q.steps.every((s,i)=>s.requirement===shape[i][0]&&(shape[i][1]===undefined||s.count===shape[i][1])));
  for(const [i,n] of Object.entries(counters))require(Number(i)<=index&&Number.isInteger(n)&&n>=0&&n<=q.steps[i].count);
  result.push({id,stepIndex:index,completed:index===shape.length,counters});
 }
 const lagoon=kills(save,questKeys.lagoon,10);
 const lagoonIndex=['available','accepted','completed'].indexOf(lagoon.state);
 add('lagoon-training-dummies',lagoonIndex,[['none'],['kill',10]],lagoonIndex?{1:lagoon.kills}:{});
 const belt=state(save,questKeys.belt,['available','accepted','dialog','completed']);
 const transfer=phase(save,questKeys.transfer,['available','completed']);
 let beltIndex=['available','accepted','dialog','completed'].indexOf(belt);
 if(transfer==='completed'){require(belt==='completed');beltIndex=4;}
 if(beltIndex)require(lagoonIndex===2);
 add('lagoon-white-belt',beltIndex,[['none'],['white-belt',1],['none'],['none']]);
 const krillin=state(save,questKeys.krillin,['available','won','completed']);
 const krillinIndex=['available','won','completed'].indexOf(krillin);
 add('island-krillin',krillinIndex,[['story',1],['none']],krillinIndex?{0:1}:{});
 const students=kills(save,questKeys.students,20);
 const master=phase(save,questKeys.master,['available','accepted','completed']),camp=phase(save,questKeys.camp,['available','accepted','completed']);
 let islandIndex=['available','accepted','completed'].indexOf(students.state);
 if(master!=='available'){require(islandIndex===2);islandIndex=master==='accepted'?3:4;}
 if(islandIndex>=4)require(krillinIndex>0);
 if(camp!=='available'){require(islandIndex===4);islandIndex=camp==='accepted'?5:6;}
 add('island-master-training',islandIndex,[['none'],['kill',20],['none'],['quest-victory',1],['none'],['level',5]],islandIndex?{1:students.kills}:{});
 const forest=read(save,questKeys.forestRoshi,['stage','kills'],{stage:0,kills:0});
 require(Number.isInteger(forest.stage)&&forest.stage>=0&&forest.stage<=4&&Number.isInteger(forest.kills)&&forest.kills>=0&&forest.kills<=30);
 require(forest.stage>=2||forest.kills===0);require(forest.stage<3||forest.kills===30);
 if(forest.stage>=2)require(progress.spirit&&(progress.spirit.level>1||progress.spirit.points>=1));
 add('forest-roshi',forest.stage,[['item',1],['spirit-point',1],['kill',30],['level',10]],forest.stage>=2?{2:forest.kills}:{});
 const bulma=read(save,questKeys.forestBulma,['stage'],{stage:0});
 require(Number.isInteger(bulma.stage)&&bulma.stage>=0&&bulma.stage<=3);
 add('forest-bulma',bulma.stage,[['none'],['item',7],['none']]);
 const wanderer=read(save,questKeys.wanderer,['state','kills'],{state:'available',kills:0});
 const wandererIndex={available:0,accepted:1,completed:2,'bean-available':2,'bean-accepted':3,'bean-completed':4}[wanderer.state];
 require(Number.isInteger(wandererIndex)&&Number.isInteger(wanderer.kills)&&wanderer.kills>=0&&wanderer.kills<=50);
 require(wandererIndex!==0||wanderer.kills===0);require(wandererIndex<2||wanderer.kills===50);
 add('mountain-wanderer',wandererIndex,[['none'],['kill',50],['none'],['item',1]],wandererIndex?{1:wanderer.kills}:{});
 const wood=read(save,questKeys.woodcutter,['stage','won','rewarded'],{stage:0,won:false,rewarded:false});
 require(Number.isInteger(wood.stage)&&wood.stage>=0&&wood.stage<=4&&typeof wood.won==='boolean'&&typeof wood.rewarded==='boolean');
 require(!wood.won||wood.stage>=1);require(wood.stage<2||wood.won);require(wood.rewarded===(wood.stage>=3));
 add('central-forest-woodcutter',wood.stage,[['none'],['story',1],['none'],['none']],wood.won?{1:1}:{});
 const mountain=read(save,questKeys.mountain,['stage'],{stage:0});
 require(Number.isInteger(mountain.stage)&&mountain.stage>=0&&mountain.stage<=4);
 if(mountain.stage>=3)require(progress.techniques.some(t=>t.id==='fala_uderzeniowa'));
 add('mountain-roshi',mountain.stage,[['level',20],['none'],['none'],['level',25]]);
 const stadium=read(save,questKeys.stadium,['stage','wins'],{stage:0,wins:{}});
 require(Number.isInteger(stadium.stage)&&stadium.stage>=0&&stadium.stage<=6);
 const names=['Giran','Nam','Jackie Chun'],wins=stadium.wins??{};
 require(wins&&typeof wins==='object'&&!Array.isArray(wins)&&Object.entries(wins).every(([k,v])=>names.includes(k)&&typeof v==='boolean'));
 const counters={};
 for(const [i,name] of names.entries()){
  const step=i+1,won=wins[name]===true;
  require(stadium.stage<=step||won);require(!won||stadium.stage>=step);
  if(won)counters[step]=1;
 }
 add('stadium-first-tournament',stadium.stage,[['none'],['story',1],['story',1],['story',1],['none'],['item',1]],counters);
 const father=read(save,questKeys.father,['stage','rewarded'],{stage:0,rewarded:false});
 require(Number.isInteger(father.stage)&&father.stage>=0&&father.stage<=3&&father.rewarded===(father.stage===3));
 add('central-forest-lost-father',father.stage,[['none'],['item',1],['none']]);
 const fish=read(save,questKeys.fisherman,['stage','kills','bossKills'],{stage:0,kills:0,bossKills:0});
 require(Number.isInteger(fish.stage)&&fish.stage>=0&&fish.stage<=4&&Number.isInteger(fish.kills)&&fish.kills>=0&&fish.kills<=100&&[0,1].includes(fish.bossKills));
 require(fish.stage>0||fish.kills===0);require(fish.stage<2||fish.kills===100);require(fish.stage>=2||fish.bossKills===0);require(fish.stage<3||fish.bossKills===1);
 add('central-forest-fisherman',fish.stage,[['none'],['kill',100],['boss',1],['item',1]],fish.stage?{1:fish.kills,...(fish.stage>=2?{2:fish.bossKills}:{})}:{});
 const tower=read(save,questKeys.tower,['stage','cleared','version'],{stage:0,cleared:false,version:3});
 require(Number.isInteger(tower.stage)&&tower.stage>=0&&tower.stage<=21&&typeof tower.cleared==='boolean'&&tower.version===3);
 const towerShape=[['none'],['story',1],['none'],['none'],['none'],['story',1],['none'],['none'],['none'],['none'],['climb',1],['none'],['none'],['climb',1],['none'],['climb',1],['none'],['item',1],['level',35],['story',1],['none']];
 const towerCount={};
 const towerCounted=[1,5,10,13,15,19];
 require(!tower.cleared||towerCounted.includes(tower.stage));require(!tower.stage||wood.stage===4);
 for(const i of towerCounted)if(tower.stage>i||tower.stage===i&&tower.cleared)towerCount[i]=1;
 add('high-tower-journey',tower.stage,towerShape,towerCount);
 const north=read(save,questKeys.north,['stage','kills','won'],{stage:0,kills:0,won:false});
 require(Number.isInteger(north.stage)&&north.stage>=0&&north.stage<=16&&Number.isInteger(north.kills)&&north.kills>=0&&north.kills<=200&&typeof north.won==='boolean');
 require(north.stage===6||north.kills===0);require(!north.won||[8,10,11].includes(north.stage));require(!north.stage||tower.stage===21);
 const northCount={};
 if(north.stage>=6)northCount[6]=north.stage>6?200:north.kills;
 for(const i of [8,10,11])if(north.stage>i||north.stage===i&&north.won)northCount[i]=1;
 add('north-journey',north.stage,[['none'],['none'],['none'],['item',1],['none'],['none'],['kill',200],['none'],['story',1],['none'],['story',1],['story',1],['none'],['item',1],['none'],['level',50]],northCount);
 const hunt=read(save,questKeys.hunt,['stage','kills','won'],{stage:0,kills:0,won:false});
 const goals=[0,100,200,500,0,0];
 require(Number.isInteger(hunt.stage)&&hunt.stage>=0&&hunt.stage<=5&&Number.isInteger(hunt.kills)&&hunt.kills>=0&&hunt.kills<=goals[hunt.stage]&&hunt.won===false);
 const huntCount={};for(const i of [1,2,3])if(hunt.stage>=i)huntCount[i]=hunt.stage>i?goals[i]:hunt.kills;
 add('north-forester',hunt.stage,[['none'],['kill',100],['kill',200],['kill',500],['none']],huntCount);
 const town=read(save,questKeys.town,['stage','won'],{stage:0,won:false});
 require(Number.isInteger(town.stage)&&town.stage>=0&&town.stage<=5&&typeof town.won==='boolean');
 require(!(town.stage||town.won)||north.stage===16);require(town.stage===0||town.won);
 add('mountain-town-journey',town.stage,[['story',1],['none'],['none'],['level',60],['none']],town.won?{0:1}:{},town.won);
 const treasures=read(save,questKeys.treasures,['stage'],{stage:0});
 require(Number.isInteger(treasures.stage)&&treasures.stage>=0&&treasures.stage<=8);
 add('mountain-town-treasures',treasures.stage,[['none'],...Array.from({length:6},()=>['item',1]),['level',600]]);
 // Dynamic editor quests use the current stage, a single kill counter and
 // an optional pending story victory. Only known, unchanged sequences are mapped.
 const editorShapes={
  'pierwsza-podroz-kontynuacja':[['none',1],['story',1],['story',1],['story',1],['story',1],['none',1],['level',70],['story',1],['none',1],['kill',1000],['none',1],['story',1],['none',1],['level',75]],
  'nowy-quest-2':[['level',65],['kill',1000],['story',1],['none',1]],
  'nowy-quest-3':[['item',50],['item',20],['item',50],['item',50],['upgrade',1],['none',1]],
  'nowy-quest-4':[['none',1],['quest',1],['none',1],['none',1],['none',1],['story',1],['story',1],['story',1],['none',1],['none',1],['none',1]]
 };
 const editor=read(save,questKeys.editor,Object.keys(editorShapes),{});
 for(const [id,shape] of Object.entries(editorShapes)){
  if(!Object.hasOwn(editor,id))continue;
  const x=read(editor,id,['stage','kills','won','accepted'],null);
  require(x&&Number.isInteger(x.stage)&&x.stage>=0&&x.stage<=shape.length);
  require(Number.isInteger(x.kills)&&x.kills>=0);
  require(x.won===undefined||typeof x.won==='boolean');
  require(x.accepted===undefined||typeof x.accepted==='boolean');
  // V2 represents acceptance as a started quest at the current stage.
  if(x.accepted===true)require(x.stage<shape.length&&definitions.some(d=>d.kind==='pickup'&&d.id!=='north-pickup-ball'&&d.data?.questId===id&&d.data.when==='accepted'&&d.data.stage===x.stage));
  const step=shape[x.stage],kind=step?.[0];
  require(kind==='kill'?x.kills<=step[1]:x.kills===0);
  require(x.won!==true||kind==='story');
  if(id==='pierwsza-podroz-kontynuacja'&&(x.stage||x.won||x.kills||x.accepted))require(town.stage===5);
  if(id==='nowy-quest-4'&&x.stage>=2)require(result.some(q=>q.id==='pierwsza-podroz-kontynuacja'&&q.completed));
  const counts={};
  for(let i=0;i<x.stage;i++)if(['kill','story'].includes(shape[i][0]))counts[i]=shape[i][1];
  if(kind==='kill')counts[x.stage]=x.kills;
  if(kind==='story'&&x.won)counts[x.stage]=1;
  add(id,x.stage,shape,counts,!!x.won||x.kills>0||x.accepted===true);
 }
 return result;
}
// Legacy reward flags are stored on the character, not in localStorage save fields.
// Validate them against imported progress. Base attribute rewards are already in c.stats.
export function legacyQuestBonuses(character,quests){
 const stage=id=>quests.find(q=>q.id===id)?.stepIndex??0;
 const flags=character.questRewards;
 const done=(id,i)=>stage(id)>i;
 const cleared=(id,i)=>done(id,i)||(stage(id)===i&&quests.find(q=>q.id===id)?.counters[i]===1);
 const expected={
  'lagoon-training-dummies-10-v1':stage('lagoon-training-dummies')>=2,
  'master-krillin-v1':stage('island-master-training')>=4,
  'mountain-roshi-ki-v1':stage('mountain-roshi')>=2,
  'mountain-wanderer-stats-v1':stage('mountain-wanderer')>=2,
  'mountain-wanderer-defense-v1':stage('mountain-wanderer')>=4,
  ...Object.fromEntries(Object.entries({'general':5,'injury':7,'bag':16,'heal':17,'quest-red-staff':19}).map(([k,i])=>['high-tower-journey-'+k,done('high-tower-journey',i)])),
  ...Object.fromEntries(Object.entries({'stats-first':10,'attack-speed':13,'stats-last':15}).map(([k,i])=>['high-tower-journey-'+k,cleared('high-tower-journey',i)])),
  ...Object.fromEntries(Object.entries({'north-return-ball':3,'north-village-bag':6,'north-lord-stats':10,'north-rescue':11,'north-village-ball':13,'north-village-materials':14}).map(([k,i])=>['high-tower-journey-'+k,done('north-journey',i)])),
  ...Object.fromEntries(Object.entries({'north-hunt-first':1,'north-hunt-second':2,'north-hunt-third':3}).map(([k,i])=>['high-tower-journey-'+k,done('north-forester',i)])),
  'high-tower-journey-north-pickup-ball':stage('north-journey')>3||(stage('north-journey')===3&&flags?.['high-tower-journey-north-pickup-ball']===true),
  'gm-quest:pierwsza-podroz-kontynuacja:9':done('pierwsza-podroz-kontynuacja',9),
  'gm-quest:nowy-quest-2:1':done('nowy-quest-2',1)
 };
 if(flags!==undefined){
  require(flags&&typeof flags==='object'&&!Array.isArray(flags));
  require(Object.entries(flags).every(([k,v])=>Object.hasOwn(expected,k)&&typeof v==='boolean'&&v===expected[k]));
  for(const [key,claimed] of Object.entries(expected))if(claimed)require(flags[key]===true);
 }
 const bonuses={};
 const base=character.stats??{};
 for(const key of ['questDefenseBonus','questMaxHp','questAttackSpeedPct','questTechniqueDamagePct']){
  const n=base[key]??0;
  require(Number.isSafeInteger(n));
  const wanted={
   questDefenseBonus:(expected['mountain-wanderer-defense-v1']?50:0)+(done('north-journey',11)?100:0)+(done('north-forester',3)?100:0),
   questMaxHp:(done('high-tower-journey',7)?-20:0)+(done('high-tower-journey',17)?50:0),
   questAttackSpeedPct:cleared('high-tower-journey',13)?10:0,
   questTechniqueDamagePct:done('mountain-town-treasures',3)?1:0
  };
  require(n===wanted[key]);
  if(n!==0)bonuses[key]=n;
 }
 return bonuses;
}
export async function persistLegacyQuests(c,characterId,revisionId,quests){
 for(const q of quests){
  await c.query('INSERT INTO character_quest_progress(character_id,quest_id,revision_id,step_index,completed) VALUES($1,$2,$3,$4,$5)',[characterId,q.id,revisionId,q.stepIndex,q.completed]);
  for(let i=0;i<q.stepIndex;i++)await c.query('INSERT INTO character_quest_step_claims(character_id,quest_id,step_index) VALUES($1,$2,$3)',[characterId,q.id,i]);
  for(const [i,n] of Object.entries(q.counters))if(n)await c.query('INSERT INTO character_quest_step_counters(character_id,quest_id,step_index,counter) VALUES($1,$2,$3,$4)',[characterId,q.id,Number(i),n]);
 }
}

// The native legacy pickup used a reward flag, not an editor pickup key.
// A completed hand-in also proves the one-time pickup must not be reissued.
export function legacyPickupClaims(character,quests,definitions,save){
 const stage=quests.find(q=>q.id==='north-journey')?.stepIndex??0;
 const flag=character.questRewards?.['high-tower-journey-north-pickup-ball'];
 const raw=save.dboidle_inventory_v1_;
 let bag=[];
 if(raw!==undefined){try{bag=JSON.parse(raw);}catch{fail();}require(Array.isArray(bag));}
 const hasBall=bag.includes('quest-three-star-ball');
 if(stage===3){
  // The pending native hand-in must retain its actual item and its receipt.
  require(flag!==true||hasBall);
  require(!hasBall||flag===true);
 }
 require(flag!==true||stage>=3);
 const claims=legacyEditorPickupClaims(save,quests,definitions);
 if(stage<4&&flag!==true)return claims;
 const p=definitions.find(d=>d.kind==='pickup'&&d.id==='north-pickup-ball')?.data;
 const expected={id:'north-pickup-ball',mapId:'mountainLake',itemId:'quest-three-star-ball',x:720,y:784,amount:1,when:'accepted',questId:'north-journey',stage:3};
 require(p&&Object.entries(expected).every(([k,v])=>p[k]===v));
 require(definitions.some(d=>d.kind==='item'&&d.id===expected.itemId));
 return [...claims,expected.id];
}
// Stable pickup IDs suppress future collection only. Never grant inventory
// based on a client receipt, and never accept unknown or native receipt IDs.
export function legacyEditorPickupClaims(save,quests,definitions){
 const defs=definitions.filter(d=>d.kind==='pickup'&&d.id!=='north-pickup-ball');
 const receipts=read(save,questKeys.editorPickups,defs.map(d=>d.id),{});
 const result=[];
 for(const [id,value] of Object.entries(receipts)){
  require(value==='1');
  const matches=defs.filter(d=>d.id===id);
  require(matches.length===1);
  let p;try{p=validatePickup(matches[0].data,id);}catch{fail();}
  require(definitions.some(d=>d.kind==='item'&&d.id===p.itemId));
  if(p.when!=='always'){
   const def=definitions.find(d=>d.kind==='quest'&&d.id===p.questId)?.data;
   const progress=quests.find(q=>q.id===p.questId);
   require(def&&Array.isArray(def.steps)&&progress);
   require(p.when==='complete'||p.stage<def.steps.length);
   if(p.when==='complete')require(progress.completed);
   else if(p.when==='after')require(progress.stepIndex>p.stage);
   else{
    require(progress.stepIndex>=p.stage);
    if(progress.stepIndex===p.stage){
     const editor=read(save,questKeys.editor,['pierwsza-podroz-kontynuacja','nowy-quest-2','nowy-quest-3','nowy-quest-4'],{});
     const state=read(editor,p.questId,['stage','kills','won','accepted'],null);
     require(state?.accepted===true&&state.stage===p.stage);
    }
   }
  }
  result.push(id);
 }
 return result.sort();
}
export async function persistLegacyPickupClaims(c,characterId,revisionId,claims){
 for(const pickupId of claims)await c.query('INSERT INTO character_map_pickup_claims(character_id,pickup_id,revision_id) VALUES($1,$2,$3)',[characterId,pickupId,revisionId]);
}
