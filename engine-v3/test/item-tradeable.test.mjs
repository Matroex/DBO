import test from 'node:test';
import assert from 'node:assert/strict';
import {tradeable} from '../src/character/market.mjs';

test('item trade flag from the creator controls the market',()=>{
 assert.equal(tradeable('ki-particle',{slot:'uzytkowy',tradeable:false}),false);
 assert.equal(tradeable('ki-particle',{slot:'uzytkowy'}),true);
 assert.equal(tradeable('quest-x',{slot:'uzytkowy'}),false);
});
