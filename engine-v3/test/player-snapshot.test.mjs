import test from 'node:test';
import assert from 'node:assert/strict';
import {loadPlayerSnapshot} from '../src/battle/player-snapshot.mjs';
const rules={attributes:{attackPerStrength:.5,defensePerEndurance:.1,spiritAttackFactor:.5},vitals:{baseHp:300,baseKi:500,hpPerEndurance:.1,kiPerKi:.01},item_scaling:{qualityMultipliers:[1,1.1,1.25,1.5,2],flatGrowth:1.5,percentTarget:5,percentTargetLevel:9,maxUpgrade:10},sign_bonuses:{}};
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8,actual+' != '+expected);
function fixture(stats,skills={},guild=null,spirit={},worn=[]){
 return {query:async(sql)=>{
 let rows;
 if(sql.includes('FROM characters WHERE'))rows=[{id:'hero',level:100,race_id:'saiyan'}];
 else if(sql.includes('FROM character_stats'))rows=Object.entries(stats).map(([stat_id,value])=>({stat_id,value}));
 else if(sql.includes('FROM character_quest_bonuses'))rows=[];
 else if(sql.includes('FROM character_power_tower'))rows=[];
 else if(sql.includes('FROM character_skills'))rows=Object.entries(skills).map(([skill_id,level])=>({skill_id,level}));
 else if(sql.includes('FROM guild_members'))rows=guild?[guild]:[];
 else if(sql.includes('FROM character_spirit_progress'))rows=[{bonuses:spirit}];
 else if(sql.includes('FROM content_definitions'))rows=Object.entries(rules).map(([definition_id,data])=>({definition_id,data}));
 else if(sql.includes('FROM inventory_items'))rows=worn;
 else if(sql.includes('FROM character_streaks')||sql.includes('FROM character_titles')||sql.includes('FROM character_medals')||sql.includes('character_transformation_state'))rows=[];
 else throw Error('Unexpected query '+sql);
 return {rows};
 }};
}
test('starter snapshot matches legacy baseline',async()=>{
 const x=await loadPlayerSnapshot(fixture({strength:4,speed:5,endurance:6,intelligence:2,ki:2}),'hero','revision');
 assert.deepEqual(x.attack,{min:2,max:2});near(x.armor,.6);near(x.maxHp,300.6);near(x.maxKi,500.02);
});
test('combined spirit, skills, guild, gear, quest and GM override',async()=>{
 const x=await loadPlayerSnapshot(fixture({strength:100,speed:100,endurance:100,intelligence:100,ki:100,attackValuePct:10,physicalAttackPower:7,questDefenseBonus:50,questMaxHp:-20,questMaxKi:100,gmMaxHp:1000},{medytacja:6,postawa:6},{level:40,buildings:{arena:10,pantry:10}},{stats:5,attack:4},[{definition_id:'test',quality_id:'common',upgrade_level:0,attributes:{},data:{slot:'bron',qualityIds:['common'],base:{physicalAttackPower:20,defense:10,hp:50}}}]),'hero','revision');
 const stat=(100*1.05+300)*1.02;
 near(x.attributes.strength,stat);
 assert.deepEqual(x.attack,{min:Math.ceil(stat*.5*1.12)+7+20+5,max:Math.ceil(stat*.5*1.12)+7+20+5});
 near(x.armor,(stat*.1+20+10+50)*1.01);
 near(x.maxHp,(1000+600-20)*1.02);
 near(x.maxKi,(600+stat*.01)*1.01);
});

test('flat allStats and individual equipment attributes add up; gear ki is not the KI attribute',async()=>{
 const stats={strength:100,speed:100,endurance:100,intelligence:100,ki:100};
 const worn=[{definition_id:'test',quality_id:'common',upgrade_level:0,attributes:{},data:{slot:'bron',category:'pvp',qualityIds:['common'],base:{strength:30,ki:50,allStats:20}}}];
 for(const mode of ['pvp']){
  const x=await loadPlayerSnapshot(fixture(stats,{},null,{},worn),'hero','revision',{mode});
  assert.equal(x.attributes.strength,150);
  assert.equal(x.attributes.speed,120);
  assert.equal(x.attributes.ki,120);
 }
});
