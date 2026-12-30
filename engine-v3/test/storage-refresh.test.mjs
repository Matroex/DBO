import {test} from 'node:test';
import assert from 'node:assert/strict';
import {storageRefresh} from '../src/client/inventory-view.mjs';

test('magazyn odświeża tylko to, co zmienia akcja',()=>{
 assert.equal(storageRefresh('move',{from:'warehouse',to:'warehouse'}),'none');
 assert.equal(storageRefresh('move',{from:'bag',to:'warehouse'}),'inventory');
 assert.equal(storageRefresh('move',{from:'warehouse',to:'bag'}),'inventory');
 assert.equal(storageRefresh('unlock',{price:5}),'full');
 assert.equal(storageRefresh('capsule',{price:5}),'full');
 assert.equal(storageRefresh('upgrade',{price:5,level:0}),'full');
 // Brak akcji to ścieżka błędu: wtedy odświeżamy całą grę.
 assert.equal(storageRefresh(),'full');
 assert.equal(storageRefresh('move'),'full');
});
