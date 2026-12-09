import test from 'node:test';
import assert from 'node:assert/strict';
import {saveSections,saveSummary,unsavedText} from '../public/creator-save.mjs';
// Sekcja z własnym stanem: zapis czyści zmiany, chyba że ma się nie udać.
const section=(label,{fail=false,throws=false}={})=>{const s={label,pending:true,calls:0,dirty:()=>s.pending,save:async()=>{s.calls++;if(throws)throw Error('serwer odmówił');if(!fail)s.pending=false;}};return s;};
test('saves every dirty section once and skips clean ones',async()=>{
 const a=section('mapy'),b=section('quest'),clean=section('przedmiot');clean.pending=false;
 const result=await saveSections([a,clean,b]);
 assert.deepEqual(result,{ok:true,saved:['mapy','quest'],problems:[]});
 assert.deepEqual([a.calls,clean.calls,b.calls],[1,0,1]);
});
test('one failing section does not block the rest and is reported with the reason',async()=>{
 const a=section('mapy',{fail:true}),b=section('quest'),c=section('przeciwnik',{throws:true});
 const result=await saveSections([a,b,c],{failure:()=>'Etap 1: brak celu.'});
 assert.equal(result.ok,false);
 assert.deepEqual(result.saved,['quest']);
 assert.deepEqual(result.problems,['mapy: nie zapisano — Etap 1: brak celu.','przeciwnik: serwer odmówił']);
 assert.equal(b.pending,false);
});
test('summaries tell the user what was saved or what is left',()=>{
 assert.equal(saveSummary({ok:true,saved:[],problems:[]}),'✓ Wszystko jest zapisane.');
 assert.equal(saveSummary({ok:true,saved:['mapy','quest'],problems:[]}),'✓ Zapisano wszystko: mapy, quest.');
 assert.match(saveSummary({ok:false,saved:['mapy'],problems:['quest: Podaj nazwę']}),/Nie wszystko.*quest: Podaj nazwę.*Zapisano: mapy/);
 assert.equal(unsavedText([]),'✓ Wszystko zapisane');
 assert.equal(unsavedText(['mapy','quest']),'● Niezapisane: mapy, quest');
});
