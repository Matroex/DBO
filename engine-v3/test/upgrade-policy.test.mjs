import test from 'node:test';
import assert from 'node:assert/strict';
import {standardUpgradeAllowed} from '../dist/domain/upgrade-policy.js';
test('special equipment excluded from standard enhancement',()=>{for(const slot of ['chi','symbol','znak','stroj','Strój treningowy','esencja','scouter'])assert.equal(standardUpgradeAllowed(slot),false);assert.equal(standardUpgradeAllowed('weapon'),true);});

test('Strój Ucznia is armor, while training outfits and blocked slots remain excluded',()=>{
 assert.equal(standardUpgradeAllowed('zbroja','Strój Ucznia'),true);
 assert.equal(standardUpgradeAllowed('zbroja','Strój Ucznia',['zbroja']),false);
 assert.equal(standardUpgradeAllowed('stroj','Strój Ucznia'),false);
 assert.equal(standardUpgradeAllowed('zbroja','Strój treningowy mistrza'),false);
});
