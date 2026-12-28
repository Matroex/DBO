import {realmFloors} from './world-realm.mjs';
export const terrainPalette=Object.freeze([{"id":0,"key":"grass","name":"Trawa","blocked":false,"group":"grass","color":"#5c792b"},{"id":1,"key":"grass_lush","name":"Bujna trawa","blocked":false,"group":"grass","color":"#3d692f"},{"id":2,"key":"path","name":"Droga","blocked":false,"group":"path","color":"#9a7141"},{"id":3,"key":"sand","name":"Piasek","blocked":false,"group":"sand","color":"#d0ae6f"},{"id":4,"key":"stone","name":"Kamienna posadzka","blocked":false,"group":"floor","color":"#7b8484"},{"id":5,"key":"water","name":"Woda","blocked":true,"group":"water","color":"#2095b0"},{"id":6,"key":"forest","name":"Gęsty las","blocked":true,"group":"forest","color":"#2a5223"},{"id":7,"key":"rock","name":"Skały","blocked":true,"group":"rock","color":"#5b635e"},{"id":8,"key":"wall","name":"Mur","blocked":true,"group":"wall","color":"#6a6f78"},{"id":9,"key":"dirt","name":"Ziemia","blocked":false,"group":"path","color":"#745437"},{"id":10,"key":"meadow","name":"Jasna łąka","blocked":false,"group":"grass","color":"#778f3e"},{"id":11,"key":"moss","name":"Mech","blocked":false,"group":"grass","color":"#375634"},{"id":12,"key":"dust","name":"Sucha ścieżka","blocked":false,"group":"path","color":"#af8151"},{"id":13,"key":"beach","name":"Jasny piasek","blocked":false,"group":"sand","color":"#cfbe97"},{"id":14,"key":"shallows","name":"Turkusowa woda","blocked":true,"group":"water","color":"#30b3b4"},{"id":15,"key":"deep_water","name":"Głęboka woda","blocked":true,"group":"water","color":"#174f7d"},{"id":16,"key":"forest_light","name":"Jasny las","blocked":true,"group":"forest","color":"#3d6125"},{"id":17,"key":"forest_dark","name":"Ciemny las","blocked":true,"group":"forest","color":"#1f412f"},{"id":18,"key":"canyon","name":"Skały kanionu","blocked":true,"group":"rock","color":"#987051"},{"id":19,"key":"cliff","name":"Szary klif","blocked":true,"group":"rock","color":"#707689"},{"id":20,"key":"snow","name":"Śnieg","blocked":false,"group":"ground","color":"#e2e5e0"},{"id":21,"key":"ice","name":"Lód","blocked":false,"group":"floor","color":"#81c0cf"},{"id":22,"key":"courtyard","name":"Bruk placu","blocked":false,"group":"floor","color":"#9d8e77"},{"id":23,"key":"red_wall","name":"Ceglany mur","blocked":true,"group":"wall","color":"#9d5844"},{"id":24,"key":"wood","name":"Drewniana podłoga / most","blocked":false,"group":"floor","color":"#6f563b"},{"id":25,"key":"city","name":"Ciemna posadzka","blocked":false,"group":"floor","color":"#5b636d"},{"id":26,"key":"mud","name":"Błoto","blocked":false,"group":"path","color":"#53403a"},{"id":27,"key":"dry_grass","name":"Sucha trawa","blocked":false,"group":"grass","color":"#7f6b41"},{"id":28,"key":"lava","name":"Lawa","blocked":true,"group":"lava","color":"#953520"},{"id":29,"key":"volcanic","name":"Skała wulkaniczna","blocked":true,"group":"rock","color":"#40333c"},{"id":30,"key":"temple","name":"Płyty świątyni","blocked":false,"group":"floor","color":"#c9c0a3"},{"id":31,"key":"metal","name":"Metalowa podłoga","blocked":false,"group":"floor","color":"#517880"},{"id":32,"key":"sky","name":"Wysokie niebo","blocked":true,"group":"sky","color":"#64ade0"},{"id":33,"key":"cloud","name":"Morze chmur","blocked":true,"group":"sky","color":"#bfdff0"},{"id":34,"key":"twilight","name":"Niebo o zmierzchu","blocked":true,"group":"sky","color":"#957ba8"},{"id":35,"key":"space","name":"Głęboki kosmos","blocked":true,"group":"sky","color":"#18283e"},{"id":36,"key":"ivory","name":"Płyty z kości słoniowej","blocked":false,"group":"palace","color":"#e1d8be"},{"id":37,"key":"jade","name":"Nefrytowy chodnik","blocked":false,"group":"palace","color":"#719d92"},{"id":38,"key":"gold","name":"Złota mozaika","blocked":false,"group":"palace","color":"#b29b6d"},{"id":39,"key":"bridge","name":"Most powietrzny","blocked":false,"group":"palace","color":"#b8aaaa"},{"id":40,"key":"alienMeadow","name":"Turkusowa łąka","blocked":false,"group":"planet","color":"#5dafa1"},{"id":41,"key":"alienSoil","name":"Wrzosowa gleba","blocked":false,"group":"planet","color":"#977b9e"},{"id":42,"key":"alienLake","name":"Szmaragdowe jezioro","blocked":true,"group":"water","color":"#35998b"},{"id":43,"key":"redSand","name":"Rdzawy piach","blocked":false,"group":"planet","color":"#c68967"},{"id":44,"key":"ash","name":"Popiół","blocked":false,"group":"planet","color":"#665c66"},{"id":45,"key":"hangar","name":"Płyty hangaru","blocked":false,"group":"tech","color":"#52697b"},{"id":46,"key":"deck","name":"Pokład stacji","blocked":false,"group":"tech","color":"#687b83"},{"id":47,"key":"spirit","name":"Droga duchów","blocked":false,"group":"palace","color":"#d3ac69"},{"id":48,"key":"nmAzure","name":"Błękitna murawa","blocked":false,"group":"namekGrass","color":"#5bada7"},{"id":49,"key":"nmMint","name":"Miętowa łąka","blocked":false,"group":"namekGrass","color":"#90c7a6"},{"id":50,"key":"nmTurquoise","name":"Turkusowe zarośla","blocked":false,"group":"namekGrass","color":"#499c91"},{"id":51,"key":"nmLilac","name":"Liliowe kwiaty na łące","blocked":false,"group":"namekGrass","color":"#69a199"},{"id":52,"key":"nmReed","name":"Szuwary Namek","blocked":false,"group":"namekGrass","color":"#79ad88"},{"id":53,"key":"nmMoss","name":"Mech źródlany","blocked":false,"group":"namekGrass","color":"#659987"},{"id":54,"key":"nmShale","name":"Liliowy łupek","blocked":true,"group":"namekRock","color":"#88789b"},{"id":55,"key":"nmStrata","name":"Warstwy urwiska","blocked":true,"group":"namekRock","color":"#997f9e"},{"id":56,"key":"nmChalk","name":"Kredowy klif","blocked":true,"group":"namekRock","color":"#b6acaf"},{"id":57,"key":"nmCrag","name":"Fioletowe rumowisko","blocked":true,"group":"namekRock","color":"#776689"},{"id":58,"key":"nmTop","name":"Szczyt płaskowyżu","blocked":false,"group":"namekGround","color":"#b5a3aa"},{"id":59,"key":"nmPearl","name":"Perłowa plaża","blocked":false,"group":"namekGround","color":"#c8c0ab"},{"id":60,"key":"nmGravel","name":"Różowy żwir","blocked":false,"group":"namekGround","color":"#b29a95"},{"id":61,"key":"nmDust","name":"Ścieżka wioski","blocked":false,"group":"namekGround","color":"#ae927b"},{"id":62,"key":"nmMud","name":"Wilgotny muł","blocked":false,"group":"namekGround","color":"#788579"},{"id":63,"key":"nmFord","name":"Kamienisty bród","blocked":false,"group":"namekGround","color":"#87aaa0"},{"id":64,"key":"nmShoal","name":"Lazurowa płycizna","blocked":true,"group":"namekWater","color":"#69cbb6"},{"id":65,"key":"nmLake","name":"Jezioro jadeitowe","blocked":true,"group":"namekWater","color":"#328c86"},{"id":66,"key":"nmDeep","name":"Toń szmaragdowa","blocked":true,"group":"namekWater","color":"#275e70"},{"id":67,"key":"nmLagoon","name":"Laguna seledynowa","blocked":true,"group":"namekWater","color":"#6bbfa0"},{"id":68,"key":"nmFarm","name":"Grządki sadzonek","blocked":false,"group":"namekGround","color":"#78684f"},{"id":69,"key":"nmShell","name":"Muszlowy bruk","blocked":false,"group":"namekGround","color":"#c2beb0"},{"id":70,"key":"nmObsidian","name":"Obsydian Namek","blocked":true,"group":"namekRock","color":"#534655"},{"id":71,"key":"nmFault","name":"Pęknięcie magmowe","blocked":true,"group":"namekRock","color":"#654b50"},{"id":72,"key":"nmCinder","name":"Wypalona równina","blocked":false,"group":"namekGround","color":"#796869"},{"id":73,"key":"nmDry","name":"Wyschnięte dno","blocked":false,"group":"namekGround","color":"#ac8f7a"},{"id":74,"key":"nmCrystal","name":"Kryształowe złoże","blocked":true,"group":"namekRock","color":"#736b93"},{"id":75,"key":"nmBridge","name":"Kładka osady","blocked":false,"group":"namekGround","color":"#91785c"},{"id":76,"key":"nmRuins","name":"Ruiny przyszłości","blocked":false,"group":"worldGround","color":"#6f7882"},{"id":77,"key":"nmCircuit","name":"Podłoga laboratorium czasu","blocked":false,"group":"worldGround","color":"#626f80"},{"id":78,"key":"nmFrost","name":"Zmarzlina","blocked":false,"group":"worldGround","color":"#a3b8c2"},{"id":79,"key":"nmArena","name":"Płyty turniejowe","blocked":false,"group":"worldGround","color":"#b7b0a7"},...realmFloors.map(([key,name,blocked,group,color],i)=>({id:80+i,key,name,blocked:!!blocked,group,color}))]);
export function newTerrainMap({id,name,sizeX,sizeY,tile=0}){
 if(!/^[a-z0-9-]{1,80}$/.test(id)||!name.trim()||![sizeX,sizeY].every(n=>Number.isInteger(n)&&n>=10)||sizeX>200||sizeY>100||!terrainPalette[tile])throw Error('Nieprawidłowe parametry mapy');
 const terrain={version:1,tiles:Array(sizeX*sizeY).fill(tile)};
 return rebuildTerrain({id,name,sizeX,sizeY,terrain,spawn:null,npc:[],scenery:[],portals:[],blocked:[],geometry:null});
}
function runs(map){
 const result=[];
 for(let y=0;y<map.sizeY;y++){let start=-1;for(let x=0;x<=map.sizeX;x++){
 const hit=x<map.sizeX&&terrainPalette[map.terrain.tiles[y*map.sizeX+x]]?.blocked;
 if(hit&&start<0)start=x;
 if(!hit&&start>=0){result.push([start*32,y*32,x*32,(y+1)*32]);start=-1;}
 }}
 return result;
}
export function paintTerrain(map,a,b,tile,{mode='rectangle',radius=1}={}){
 if(!map.terrain||!terrainPalette[tile])throw Error('Wybierz mapę kafelkową i materiał');
 if(![a.x,a.y,b.x,b.y].every(Number.isFinite)||!['rectangle','brush','fill'].includes(mode)||!Number.isInteger(radius)||radius<1||radius>12)throw Error('Nieprawidłowy pędzel');
 const next=structuredClone(map);
 // Separate generated runs from manual geometry before changing tiles.
 const oldRuns=runs(next),manual=structuredClone(next.geometry?.blocked??[]);
 for(const r of oldRuns){const index=manual.findLastIndex(v=>v.every((n,i)=>n===r[i]));if(index>=0)manual.splice(index,1);}
 const w=next.sizeX,h=next.sizeY,tiles=next.terrain.tiles;
 const clamp=(n,max)=>Math.max(0,Math.min(max-1,Math.floor(n/32)));
 const x0=clamp(a.x,w),y0=clamp(a.y,h),x1=clamp(b.x,w),y1=clamp(b.y,h);
 const put=(x,y)=>{if(x>=0&&x<w&&y>=0&&y<h)tiles[y*w+x]=tile;};
 if(mode==='rectangle'){
  for(let y=Math.min(y0,y1);y<=Math.max(y0,y1);y++)for(let x=Math.min(x0,x1);x<=Math.max(x0,x1);x++)put(x,y);
 }else if(mode==='brush'){
  const steps=Math.max(Math.abs(x1-x0),Math.abs(y1-y0),1);
  for(let i=0;i<=steps;i++){
   const x=Math.round(x0+(x1-x0)*i/steps),y=Math.round(y0+(y1-y0)*i/steps);
   for(let dy=1-radius;dy<radius;dy++)for(let dx=1-radius;dx<radius;dx++)if(dx*dx+dy*dy<radius*radius)put(x+dx,y+dy);
  }
 }else{
  const original=tiles[y0*w+x0];
  if(original!==tile){const queue=[y0*w+x0];tiles[queue[0]]=tile;
   for(let i=0;i<queue.length;i++){const p=queue[i],x=p%w,y=Math.floor(p/w);
    for(const [nx,ny] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]])if(nx>=0&&nx<w&&ny>=0&&ny<h&&tiles[ny*w+nx]===original){tiles[ny*w+nx]=tile;queue.push(ny*w+nx);}
   }
  }
 }
 return rebuildTerrain(next,manual);
}
function rebuildTerrain(map,manual=[]){
 const d=map.terrain.terrace,cells=[];
 if(d)for(let y=0;y<map.sizeY;y++)for(let x=0;x<map.sizeX;x++)if(map.terrain.tiles[y*map.sizeX+x]===38&&Math.abs(Math.hypot((x+.5)*32-d.x,(y+.5)*32-d.y)-d.r)<=48)cells.push([x*32,y*32,(x+1)*32,(y+1)*32]);
 map.geometry={...map.geometry,width:map.sizeX*32,height:map.sizeY*32,blocked:[...manual,...runs(map)],complete:false,terrainImported:true,...(d?{terrace:{...d,cells}}:{})};
 return map;
}

 // PNG maps retain their source image. Overlay cells are sparse and transparent when absent.
 export function paintLegacyOverlay(map,a,b,tile,{mode='rectangle',radius=1,erase=false}={}){
  if(map.terrain||typeof map.art!=='string'||!map.art)throw Error('Wybierz mapę z tłem PNG');
  const w=map.sizeX,h=map.sizeY;
  if(![w,h].every(n=>Number.isInteger(n)&&n>0)||w>200||h>100||![a.x,a.y,b.x,b.y].every(Number.isFinite)||!terrainPalette[tile]||!['rectangle','brush'].includes(mode)||!Number.isInteger(radius)||radius<1||radius>12)throw Error('Nieprawidłowy pędzel nakładki');
  const next=structuredClone(map),overlay=next.editorOverlay??{version:1,cells:{}};
  if(overlay.version!==1||!overlay.cells||Array.isArray(overlay.cells))throw Error('Nieprawidłowa nakładka');
  const clamp=(v,n)=>Math.max(0,Math.min(n-1,Math.floor(v/32)));
  const x0=clamp(a.x,w),y0=clamp(a.y,h),x1=clamp(b.x,w),y1=clamp(b.y,h);
  function put(x,y){if(x<0||x>=w||y<0||y>=h)return;const key=String(y*w+x);if(erase)delete overlay.cells[key];else overlay.cells[key]=tile;}
  if(mode==='rectangle')for(let y=Math.min(y0,y1);y<=Math.max(y0,y1);y++)for(let x=Math.min(x0,x1);x<=Math.max(x0,x1);x++)put(x,y);
  else{const steps=Math.max(Math.abs(x1-x0),Math.abs(y1-y0),1);for(let i=0;i<=steps;i++){const x=Math.round(x0+(x1-x0)*i/steps),y=Math.round(y0+(y1-y0)*i/steps);for(let dy=1-radius;dy<radius;dy++)for(let dx=1-radius;dx<radius;dx++)if(dx*dx+dy*dy<radius*radius)put(x+dx,y+dy);}}
  next.editorOverlay=overlay;
  // A visual overlay never removes original obstacles or silently enables gameplay.
  if(next.geometry)next.geometry.complete=false;
  return next;
 }

// Edytor maluje pociągnięcia na kopii mapy; kolizje kafelków przeliczamy raz, po pociągnięciu.
export function commitTerrain(before,after){
 const manual=structuredClone(before.geometry?.blocked??[]);
 for(const r of runs(before)){const i=manual.findLastIndex(v=>v.every((n,j)=>n===r[j]));if(i>=0)manual.splice(i,1);}
 return rebuildTerrain(after,manual);
}
