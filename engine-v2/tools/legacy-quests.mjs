// Exact mappings from js/world.js and migrations 045, 046, 047, 048.
export const questKeys={
 lagoon:'dboidle_quest_laguna_v1_',belt:'dboidle_quest_laguna_belt_v1_',transfer:'dboidle_quest_turtle_island_v1_',
 krillin:'dboidle_quest_island_krillin_v1_',students:'dboidle_quest_island_students_v1_',master:'dboidle_quest_master_krillin_v1_',camp:'dboidle_quest_master_camp_v1_',
 forestRoshi:'dboidle_forest_roshi_v1_',forestBulma:'dboidle_forest_bulma_v1_',wanderer:'dboidle_mountain_wanderer_v1_',woodcutter:'dboidle_central_woodcutter_v1_',
 mountain:'dboidle_mountain_roshi_v1_',stadium:'dboidle_stadium_tournament_v1_'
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
 return result;
}
// Legacy reward flags are stored on the character, not in localStorage save fields.
// Validate them against imported progress. Base attribute rewards are already in c.stats.
export function legacyQuestBonuses(character,quests){
 const stage=id=>quests.find(q=>q.id===id)?.stepIndex??0;
 const flags=character.questRewards;
 const expected={
  'lagoon-training-dummies-10-v1':stage('lagoon-training-dummies')>=2,
  'master-krillin-v1':stage('island-master-training')>=4,
  'mountain-roshi-ki-v1':stage('mountain-roshi')>=2,
  'mountain-wanderer-stats-v1':stage('mountain-wanderer')>=2,
  'mountain-wanderer-defense-v1':stage('mountain-wanderer')>=4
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
  // Other bonus-bearing chains are not mapped yet. Do not discard their effects.
  if(key==='questDefenseBonus'){
   const wanted=expected['mountain-wanderer-defense-v1']?50:0;
   require(n===wanted);
  }else require(n===0);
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
