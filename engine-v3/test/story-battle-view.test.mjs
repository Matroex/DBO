import test from 'node:test';
import assert from 'node:assert/strict';
import {storyBattleView} from '../src/client/story-battle-view.mjs';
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
