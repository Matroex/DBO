import test from 'node:test';
import assert from 'node:assert/strict';
import {projectStreak,streakStats} from '../src/character/streak.mjs';
import {effectsAt,boosts} from '../src/character/dragon-shop.mjs';
import {rollMiniatureLoot} from '../dist/domain/world-loot.js';
test('streak shields preserve but never advance days and thresholds accumulate',()=>{
 assert.deepEqual(projectStreak({days:14,missed:2,shields:2}),{days:14,shields:0});
 assert.deepEqual(projectStreak({days:30,missed:3,shields:2}),{days:0,shields:0});
 assert.deepEqual(streakStats(6),{});
 assert.deepEqual(streakStats(7),{bossDamageBonusPct:10,attackValuePct:1});
 assert.deepEqual(streakStats(14),{...streakStats(7),upgradeChancePct:1,defensePct:1});
});
test('effects at kill time, inclusive start, exclusive end and separate miniature chance',()=>{
 const rows=Object.keys(boosts).map(item_id=>({item_id,starts_at:100,ends_at:200}));
 assert.deepEqual(effectsAt(rows,100),{mini:100,drop:20,xp:20,gold:25,training:10,premiumXp:0,premiumDrop:0,guildXp:0,guildGold:0,guildPointsPct:0});
 assert.deepEqual(effectsAt(rows,99),effectsAt([],99));
 assert.deepEqual(effectsAt(rows,200),effectsAt([],200));
 const table={rows:[{itemId:'miniaturowe-smocze-kule',quantity:1,chancePct:0.01}]};
 const roll=(n,b)=>rollMiniatureLoot(table,()=>n,b.mini).length;
 assert.equal(roll(.00015,effectsAt(rows,150)),1);
 assert.equal(roll(.0002,effectsAt(rows,150)),0);
 assert.equal(roll(.00015,effectsAt(rows.slice(1),150)),0);
});