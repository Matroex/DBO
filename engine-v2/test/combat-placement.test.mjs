import test from 'node:test';
import assert from 'node:assert/strict';
import {canPlaceCombatMove} from '../src/client/combat-placement.mjs';

test('original combat planner rejects repeated moves within their cooldown',()=>{
 const moves=Array(21).fill(null),wave='tech:fala_uderzeniowa';
 moves[0]=wave;moves[5]='skill:bron';
 assert.equal(canPlaceCombatMove(moves,13,wave,[]),false);
 assert.equal(canPlaceCombatMove(moves,14,wave,[]),true);
 assert.equal(canPlaceCombatMove(moves,6,'skill:bron',[]),false);
 assert.equal(canPlaceCombatMove(moves,7,'skill:bron',[]),true);
 assert.equal(canPlaceCombatMove(moves,5,null,[]),true);
 assert.equal(canPlaceCombatMove(moves,2,wave,[{id:'fala_uderzeniowa',cooldownRounds:1}]),true);
});
