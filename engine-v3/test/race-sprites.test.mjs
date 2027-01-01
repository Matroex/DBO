import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PNG} from 'pngjs';
import {createRaceSprites,createWorldForms,createGmSprites} from '../public/world-forms.mjs';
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

const walkForms={
 nameczanin:['namek-giant','namek-pakt-rasy','namek-pakt-krwi','namek-pakt-wyniesienia','namek-pakt-smoka'],
 majin:['buu-kai','buu-fuzja','buu-mystic','buu-pierwotna','buu-ssj']
};

test('Namek and Majin sheets contain a complete walk and charge, with art for each technique level',()=>{
 for(const sheet of ['namek','namekgiant','namekdragon','buukai','buufusion','buumystic','buuprimal','buussj']){
  const png=PNG.sync.read(art('forms/body-'+sheet+'.png'));
  assert.deepEqual([png.width,png.height],[384,560]);
  for(let row=0;row<5;row++){
   const frames=new Set();
   for(let frame=0;frame<4;frame++){
    const pixels=[];
    for(let y=0;y<112;y++)for(let x=0;x<96;x++){
     const offset=((row*112+y)*png.width+frame*96+x)*4;
     if(png.data[offset+3]>128){
      assert.ok(x>0&&x<95&&y>0&&y<111,sheet+' clipped');
      pixels.push(y*96+x);
     }
    }
    assert.ok(pixels.length>400,sheet);
    frames.add(pixels.join(','));
   }
   assert.ok(frames.size>=3,sheet+' row '+row);
  }
 }
 for(const id of Object.values(walkForms).flat()){
  assert.ok(transformationForms.some(f=>f.id===id));
  for(let level=1;level<=(id==='buu-ssj'||id==='namek-pakt-smoka'?1:5);level++)
   assert.ok(art('techniques/'+id+'_'+level+'.png').length>0);
 }
});

test('World forms keep race, enter only on change, restore arcs on reconnect and respect reduced motion',t=>{
 const motion={matches:false};
 globalThis.Image=class {naturalWidth=384};
 globalThis.matchMedia=()=>motion;
 t.after(()=>{delete globalThis.Image;delete globalThis.matchMedia});
 let race,body,strokes=[];
 const ctx=new Proxy({
  drawImage(...args){body=args;},
  createRadialGradient(){return {addColorStop(){}};},
  stroke(){strokes.push(this.strokeStyle);}
 },{get:(obj,key)=>obj[key]??(()=>{})});
 const forms=createWorldForms(()=>race),base={};
 function draw(time){
  strokes=[];assert.equal(forms.draw(ctx,base,3,2,time),true);
 }
 const arcs={'namek-pakt-krwi':'#ffffff','namek-pakt-smoka':'#ff7b08','buu-mystic':'#9e001c','buu-ssj':'#ff67c2',
  ssj2:'#56baff',ssj3:'#69adff','ultra-ego':'#cf69ff',mystic:'#56baff',beast:'#ee65ff'};
 for(const [key,ids] of Object.entries({...walkForms,saiyan:['ssj2','ssj3','ultra-ego'],ziemianin:['mystic','beast']})){
  race=key;
  for(const id of ids){
   const foreign=key==='majin'?'namek-giant':'buu-mystic';
   forms.setUnlocked(id,[foreign]);forms.set(foreign);assert.equal(forms.activeId(),'');
   forms.set(id);assert.equal(forms.activeId(),'');
   forms.setUnlocked(id,[id]);forms.set(id);
   assert.equal(forms.activeId(),id);
   draw(1000);draw(1450);
   assert.equal(body[2],4*body[4]);
   draw(1935);
   if(arcs[id])assert.ok(strokes.includes(arcs[id]),id);
   draw(3650);
   assert.deepEqual(body.slice(1,3),[288,2*body[4]]);
   if(walkForms[key])assert.ok(body[0].src.startsWith('/engine-art/forms/body-'+(key==='majin'?'buu':'namek')));
   forms.setUnlocked('reload-'+id,[id]);forms.set(id);draw(935);
   assert.equal(body[2],2*body[4]);
   assert.equal(forms.needsFastFrame(935),Boolean(arcs[id]));
   if(arcs[id])assert.ok(strokes.includes(arcs[id]),id);
   motion.matches=true;draw(935);assert.equal(forms.needsFastFrame(935),false);
   if(arcs[id])assert.ok(!strokes.includes(arcs[id]));
   motion.matches=false;forms.set('');assert.equal(forms.draw(ctx,base,0,0,1000),false);
  }
 }
});

test('The first SSJ2 frame waits for the sheet and starts the effect clock when ready',t=>{
 const assets=[];
 globalThis.Image=class {naturalWidth=0;constructor(){assets.push(this);}};
 globalThis.matchMedia=()=>({matches:false});
 t.after(()=>{delete globalThis.Image;delete globalThis.matchMedia;});
 const forms=createWorldForms();
 forms.setUnlocked('hero',['ssj2']);forms.set('');forms.set('ssj2');
 assert.equal(forms.draw({},null,0,0,4000),false);
 const image=assets.find(a=>a.src.endsWith('body-ssj2.png'));
 image.naturalWidth=384;
 let frame;
 const ctx=new Proxy({drawImage(...args){frame=args;},createRadialGradient(){return {addColorStop(){}};}},{get:(obj,key)=>obj[key]??(()=>{})});
 assert.equal(forms.draw(ctx,null,0,0,8000),true);
 assert.deepEqual(frame.slice(0,3),[image,0,448]);
 assert.equal(forms.needsFastFrame(8000),true);
 assert.equal(forms.needsFastFrame(9850),false);
 assert.equal(forms.needsFastFrame(10500),true);
});

test('SSJ God and Perfect SSB draw their own body between the two aura sheets, entry once then loop',t=>{
 globalThis.Image=class {naturalWidth=384};
 globalThis.matchMedia=()=>({matches:false});
 t.after(()=>{delete globalThis.Image;delete globalThis.matchMedia;});
 let calls=[];
 const ctx=new Proxy({drawImage(...args){calls.push(args);},createRadialGradient(){return {addColorStop(){}};}},{get:(obj,key)=>obj[key]??(()=>{})});
 for(const [id,key] of [['ssj-god','ssjgod'],['ssjb-perfect','ssjbperfect']]){
  const body=PNG.sync.read(art('forms/body-'+key+'.png'));
  assert.deepEqual([body.width,body.height],[384,560]);
  for(const side of ['tyl','przod']){
   const aura=PNG.sync.read(art('forms/aura-'+key+'-'+side+'.png'));
   assert.deepEqual([aura.width,aura.height],[1344,1920]);
  }
  const forms=createWorldForms();
  forms.setUnlocked(id,[id]);forms.set('');forms.set(id);
  const frame=time=>{calls=[];assert.equal(forms.draw(ctx,{src:'walk.png'},0,0,time),true);return calls;};
  const names=drawn=>drawn.map(args=>args[0].src.split('/').pop());
  frame(1000);assert.deepEqual(names(frame(2000)),['aura-'+key+'-tyl.png','body-'+key+'.png','aura-'+key+'-przod.png']);
  // Frame index = sheet column + 7 * row: entry frame 0, then 17 (flash), loop 42 and 69, back to 42.
  for(const [age,n] of [[0,0],[850,17],[2100,42],[3450,69],[3500,42]])
   assert.deepEqual(frame(1000+age)[0].slice(1,3),[n%7*192,Math.floor(n/7)*192],id+' '+age);
  // Szybkie klatki tylko na wejściu; pętla aury idzie zwykłym rytmem mapy.
  assert.equal(forms.needsFastFrame(2000),true);
  assert.equal(forms.needsFastFrame(4550),false);
 }
});

test('Entry of a sheet-aura form waits for both auras; a failed sheet leaves the drawn aura',t=>{
 const images=[];
 globalThis.Image=class {naturalWidth=384;complete=false;constructor(){images.push(this);}};
 globalThis.matchMedia=()=>({matches:false});
 t.after(()=>{delete globalThis.Image;delete globalThis.matchMedia;});
 let calls=[];
 const ctx=new Proxy({drawImage(...args){calls.push(args[0].src.split('/').pop());},createRadialGradient(){return {addColorStop(){}};}},{get:(obj,key)=>obj[key]??(()=>{})});
 const forms=createWorldForms();
 forms.setUnlocked('hero',['ssj-god']);forms.set('');forms.set('ssj-god');
 assert.equal(forms.draw(ctx,{src:'walk.png'},0,0,1000),false);
 const auras=images.filter(i=>i.src?.includes('/aura-'));
 assert.equal(auras.length,2);
 for(const aura of auras){aura.complete=true;aura.naturalWidth=0;}
 for(const body of images.filter(i=>i.src?.endsWith('/body-kaioken.png')))body.complete=true;// [L7] na sylwetkę ładowania wejście też czeka
 assert.equal(forms.draw(ctx,{src:'walk.png'},0,0,5000),true);
 assert.deepEqual(calls,['walk.png']);
});

// [T-003]
test('GM sheets; Devil form walks, stands without steps, plays the entry once and loops its last row',t=>{
 globalThis.Image=class {naturalWidth=384};
 globalThis.matchMedia=()=>({matches:false});
 t.after(()=>{delete globalThis.Image;delete globalThis.matchMedia;});
 for(const [name,size] of [['gm',[320,384]],['devil',[320,384]],['devilintro',[384,448]]]){
  const png=PNG.sync.read(art('forms/body-'+name+'.png'));
  assert.deepEqual([png.width,png.height],size,name);
 }
 let call;
 const sprites=createGmSprites(()=>{}),ctx={drawImage(...args){call=args;}};
 const draw=input=>{assert.equal(sprites.devil(ctx,input),true);return [call[0].src.split('/').pop(),...call.slice(1,3)];};
 assert.equal(sprites.walk().src,'/engine-art/forms/body-gm.png');
 assert.deepEqual(draw({moving:true,facing:2,time:3*130}),['body-devil.png',240,192]);
 assert.deepEqual([0,1,2,3].map(n=>draw({moving:false,facing:3,time:n*130})[1]),[0,160,0,160]);
 // Klatki 0…15 wierszami, potem tylko 12…15.
 for(const [step,n] of [[0,0],[5,5],[15,15],[16,12],[19,15],[20,12]])
  assert.deepEqual(draw({moving:false,facing:0,time:0,introAge:step*130}),['body-devilintro.png',n%4*96,Math.floor(n/4)*112],'step '+step);

 const forms=createWorldForms();
 // Stan zastany po wejściu do gry nie odtwarza przemiany; włączenie tak, a pierwszy krok ją kończy.
 forms.setDevil('hero',true);
 assert.equal(forms.introAge(false,1000),undefined);
 forms.setDevil('hero',false);forms.setDevil('hero',true);
 assert.equal(forms.needsFastFrame(5000),true);
 assert.equal(forms.introAge(false,1000),0);
 assert.equal(forms.introAge(false,4000),3000);
 assert.equal(forms.needsFastFrame(4000),false);
 assert.equal(forms.introAge(true,4100),undefined);
 assert.equal(forms.introAge(false,4200),undefined);
 forms.setDevil('other',true);
 assert.equal(forms.introAge(false,5000),undefined);
});

test('With Devil form on, the base button is not pressed; reduced motion freezes the Devil stance',t=>{
 const element=()=>({dataset:{},style:{setProperty(){}},children:[],setAttribute(k,v){this[k]=v},append(){},replaceChildren(...c){this.children=c}});
 globalThis.Image=class {naturalWidth=384};
 globalThis.document={createElement:element};
 globalThis.matchMedia=()=>({matches:true});
 t.after(()=>{delete globalThis.Image;delete globalThis.document;delete globalThis.matchMedia;});
 const forms=createWorldForms(),bar=forms.selector('hero');
 const pressed=()=>bar.children.map(b=>b['aria-pressed']);
 forms.setDevil('hero',false);
 assert.deepEqual(pressed(),['true','false']);
 forms.setDevil('hero',true);
 assert.deepEqual(pressed(),['false','true']);
 let x;
 const sprites=createGmSprites(()=>{}),ctx={drawImage(...args){x=args[1];}};
 sprites.devil(ctx,{moving:false,facing:0,time:130});assert.equal(x,0);
 sprites.devil(ctx,{moving:true,facing:0,time:130});assert.equal(x,80);
});
