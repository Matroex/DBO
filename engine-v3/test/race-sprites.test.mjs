import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PNG} from 'pngjs';
import {createRaceSprites,createWorldForms} from '../public/world-forms.mjs';
import {transformationForms} from '../src/character/transformations.mjs';

const art=path=>readFileSync(new URL('../../assets/'+path,import.meta.url));
test('Race sheets, cache, transparent walk cells and Frost charge poses',t=>{
 globalThis.Image=class {};
 t.after(()=>delete globalThis.Image);
 const sprite=createRaceSprites(()=>{});
 function atlas(path,w,h,rows){
  const png=PNG.sync.read(art(path));
  assert.deepEqual([png.width,png.height],[4*w,rows*h]);
  for(let i=0;i<4*rows;i++){
   let count=0;
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const offset=((Math.floor(i/4)*h+y)*png.width+i%4*w+x)*4;
    if(png.data[offset+3]>128)count++;
   }
   assert.ok(count>400&&count<w*h*.8,path+' cell '+i);
  }
 }
 for(const race of ['saiyan','ziemianin','nameczanin','majin','demon-mrozu']){
  const sheet=sprite(race);
  assert.equal(sprite(race),sheet);
  assert.equal(sheet.src,'/engine-art/player/'+(race==='saiyan'?'goku':race)+'-walk.png');
  atlas(sheet.src.slice('/engine-art/'.length),80,96,4);
 }
 for(let i=0;i<=5;i++){
  atlas('forms/body-frost'+i+'.png',96,112,5);
  if(i){
   assert.ok(transformationForms.some(f=>f.id==='frost'+i));
   assert.ok(art('techniques/form-frost'+i+'.jpg').length>0);
  }
 }
});
test('Frost forms require unlock, reset between characters and preserve Kaioken',t=>{
 globalThis.Image=class {naturalWidth=384};
 globalThis.matchMedia=()=>({matches:false});
 t.after(()=>{delete globalThis.Image;delete globalThis.matchMedia});
 let race='demon-mrozu';
 const forms=createWorldForms(()=>race);
 forms.setUnlocked('one',['kaioken']);
 forms.set('frost1');
 assert.equal(forms.activeId(),'');
 forms.set('kaioken');
 assert.equal(forms.activeId(),'kaioken');
 forms.setUnlocked('one',['frost1','frost5']);
 forms.set('frost5');
 assert.equal(forms.activeId(),'frost5');
 race='saiyan';
 forms.setUnlocked('two',['frost5','ssj']);
 forms.set('frost5');
 assert.equal(forms.activeId(),'');
 forms.set('ssj');
 assert.equal(forms.activeId(),'ssj');
});

test('Earthling techniques are hidden until learned and cannot replace Saiyan or Frost forms',t=>{
 globalThis.Image=class {naturalWidth=384};
 globalThis.matchMedia=()=>({matches:false});
 t.after(()=>{delete globalThis.Image;delete globalThis.matchMedia});
 let race='ziemianin';
 const forms=createWorldForms(()=>race);
 const ids=['potential','mystic','beast'];
 forms.setUnlocked('earth',['kaioken']);
 for(const id of ids){
  assert.ok(transformationForms.some(f=>f.id===id));
  forms.set(id);
  assert.equal(forms.activeId(),'');
  const png=PNG.sync.read(art('forms/body-'+id+'.png'));
  assert.deepEqual([png.width,png.height],[384,720]);
  for(let n=0;n<20;n++){
   let visible=0;
   for(let y=0;y<144;y++)for(let x=0;x<96;x++){
    const offset=((Math.floor(n/4)*144+y)*png.width+n%4*96+x)*4;
    if(png.data[offset+3]>128)visible++;
   }
   assert.ok(visible>400&&visible<8000,id+' cell '+n);
  }
  assert.ok(art('techniques/form-'+id+'.jpg').length>0);
 }
 forms.setUnlocked('earth',['kaioken',...ids]);
 for(const id of ['kaioken',...ids]){
  forms.set(id);
  assert.equal(forms.activeId(),id);
 }
 for(race of ['saiyan','demon-mrozu','majin','nameczanin']){
  forms.setUnlocked(race,ids);
  for(const id of ids){
   forms.set(id);
   assert.equal(forms.activeId(),'');
  }
 }
});
