import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

// Sklep Premium pokazuje te ikony w 64 px (128 px na ekranach 2x). Pełne grafiki po 1254 px ważyły razem około 3 MB.
const names=['rozszerzenie-magazynu','buty-odrzutowe','kula-doswiadczenia','wzmocnienie-gildii','smoczy-radar-precyzyjny','umowa-handlarza',
 'magiczna-fasolka','punkty-transmisji','strona-kapsuly','ulepszenie-trening','ulepszenie-kolejka','ulepszenie-duch','skrzynia-postaci-pusta',
 'smocza-kula-4','turniej-skrzynka-duza','plany-wzmocnien','zwoj-zmiany','smocze-zyczenie','mroczna-chmurka','zagubiony-zwoj-wzmocnienia','zagubiony-kamien-zmiany'];

test('ikony sklepu Premium są małe i mają kopię WebP',async()=>{
 for(const name of names){
  const url=new URL('../../assets/items/'+name+'.png',import.meta.url);
  const png=await readFile(url),webp=await readFile(new URL(url.href+'.webp'));
  const width=png.readUInt32BE(16),height=png.readUInt32BE(20);
  assert.ok(Math.max(width,height)<=192,`${name}: ${width}x${height}`);
  assert.equal(webp.toString('ascii',8,12),'WEBP',name);
  assert.ok(webp.length<=32*1024,`${name}.png.webp: ${webp.length} B`);
 }
});
