import test from 'node:test';
import assert from 'node:assert/strict';
import {storyBattleView,tournamentBattle} from '../src/client/story-battle-view.mjs';
test('story battle displays authoritative result and ordered turn events',()=>{
 const view=storyBattleView({outcome:'win',rounds:2,player:{hp:20,ki:5},enemy:{hp:0,ki:0},log:[{round:1,side:'enemy',events:[{kind:'dodge'}]},{round:2,side:'player',events:[{kind:'technique',damage:40,critical:true}]}]});
 assert.equal(view.summary,'Zwycięstwo · rundy: 2');
 assert.deepEqual(view.turns,['Runda 1 · Przeciwnik · Unik','Runda 2 · Gracz · Technika: 40 (krytyczne)']);
 assert.match(view.enemy,/HP: 0/);
});
test('invalid battle cannot display a fabricated victory',()=>{
 assert.throws(()=>storyBattleView({outcome:'win'}),/invalid_story_battle/);
 assert.throws(()=>storyBattleView({outcome:'constructor',rounds:1,log:[],player:{},enemy:{}}),/invalid_story_battle/);
});
test('story battle rounds fractional stats without changing the result data',()=>{
 const battle={outcome:'win',rounds:1,player:{hp:20.49,ki:5.5},enemy:{hp:0,ki:0},log:[{round:1,side:'player',events:[{kind:'hit',damage:7.5}]}]};
 const view=storyBattleView(battle);
 assert.equal(view.player,'Gracz · HP: 20 · KI: 6');
 assert.deepEqual(view.turns,['Runda 1 · Gracz · Atak: 8']);
 assert.equal(battle.log[0].events[0].damage,7.5);
});
test('tournament match replays with and without a stored start',()=>{
 const vitals=(player,enemy)=>({player:{hp:player,ki:7},enemy:{hp:enemy,ki:5}});
 const match={a:{id:'a'},b:{id:'npc-1'},winnerId:'a',draw:false,log:[{round:1,side:'player',events:[{kind:'hit',damage:3}],vitals:vitals(10,2)},{round:1,side:'enemy',events:[{kind:'hit',damage:4}],vitals:vitals(6,2)},{round:2,side:'player',events:[{kind:'hit',damage:2}],vitals:vitals(6,0)}]};
 const battle=tournamentBattle(match);
 assert.deepEqual(battle.start,{player:{hp:10,ki:7},enemy:{hp:5,ki:5}});
 assert.deepEqual([battle.outcome,battle.rounds,battle.enemy.hp],['win',2,0]);
 assert.equal(storyBattleView(battle).turns.length,3);
 assert.equal(tournamentBattle({...match,start:vitals(12,9)}).start.enemy.hp,9);
 assert.equal(tournamentBattle({...match,winnerId:'npc-1'}).outcome,'loss');
 assert.equal(tournamentBattle({...match,draw:true}).outcome,'draw');
});
