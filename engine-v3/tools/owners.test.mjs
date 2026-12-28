import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';

// Several people add features; a new folder or loose module must get a department when it arrives, not when it first breaks.
const departments=['Frontend i UI','Karty','Baza i CI','Świat i aktywności','Postać i ekwipunek','Walka i balans'];

test('every folder and loose module in src/ has an owning department',()=>{
 const owners=JSON.parse(readFileSync(new URL('owners.json',import.meta.url),'utf8'));
 const found=readdirSync(new URL('../src/',import.meta.url),{withFileTypes:true})
  .filter(entry=>!entry.name.startsWith('.')&&(entry.isDirectory()||/\.[cm]?[jt]sx?$/.test(entry.name)))
  .map(entry=>entry.name+(entry.isDirectory()?'/':''));
 const where='engine-v3/tools/owners.json';
 assert.deepEqual(found.filter(name=>!Object.hasOwn(owners,name)),[],`Brak opiekuna: dopisz w ${where} linię "<nazwa>": "<dział>". Działy: ${departments.join(', ')}.`);
 assert.deepEqual(Object.keys(owners).filter(name=>!found.includes(name)),[],`Tego nie ma w engine-v3/src/: usuń albo popraw wpis w ${where}.`);
 assert.deepEqual(Object.entries(owners).filter(([,owner])=>!departments.includes(owner)),[],`Nieznany dział w ${where}. Działy: ${departments.join(', ')}.`);
});
