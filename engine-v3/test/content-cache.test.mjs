// [H4] Katalog trzymamy tylko dla ostatnio odczytanej opublikowanej rewizji i zamrożony.
import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogContent,publishedRevisionId,resetContentCache} from '../src/content/content-cache.mjs';

test('item catalog keeps one frozen published revision',async()=>{
 resetContentCache();
 let loads=0;
 const publish=id=>publishedRevisionId({query:async()=>({rows:[{id}]})});
 const read=id=>catalogContent(id,'items',async()=>{loads++;return new Map([['kij',{base:{attack:1}}]]);});
 await publish('a');
 const first=await read('a');
 assert.equal(await read('a'),first);
 assert.equal(loads,1);
 assert.ok(Object.isFrozen(first.get('kij').base));
 await publish('b');
 await read('b');
 // Spóźnione żądanie ze starą rewizją czyta ją samo i nie wyrzuca nowego katalogu.
 await read('a');
 await read('b');
 assert.equal(loads,3);
 // Stary katalog nie został w pamięci.
 await publish('a');
 await read('a');
 assert.equal(loads,4);
 resetContentCache();
});
