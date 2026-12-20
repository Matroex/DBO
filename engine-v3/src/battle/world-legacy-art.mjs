// Visual definitions from the original world renderer. Map revisions own coordinates and interactions.
const portraits={
 laguna:{'Opiekun Laguny':{art:'assets/npc/opiekun-laguny.png',width:46,height:62,offsetY:3}},
 island:{Krillin:{art:'assets/npc/krillin-npc.png',width:34,height:45}},
 forest:{'Genialny Żółw':{art:'assets/npc/roshi-npc.png'},Bulma:{art:'assets/npc/bulma-npc.png'}},
 mountain:{'Genialny Żółw':{art:'assets/npc/roshi-npc.png'},'Wędrowiec':{art:'assets/npc/wedrowiec-npc.png'}},
 centralForest:{Drwal:{art:'assets/npc/drwal.png'},Rybak:{art:'assets/npc/rybak.png'},'Zagubiona Kobieta':{art:'assets/npc/zagubiona-kobieta.png'}}
};
const encounters={
 highTowerForest:{art:'assets/npc/posterunek-czerwonej-wstegi.png',width:102,height:100,offsetY:2},
 mountainLake:{art:'assets/world/polnocna-jaskinia.png',width:76,height:30,source:[170,169,1432,561]}
};
const scenery={
 highTowerForest:[
  {art:'assets/world/wysoka-wieza-mundurowi.png',x:100,y:114,width:40,height:48},
  {art:'assets/world/wysoka-wieza-oboz.png',x:509,y:125,width:61,height:62},
  {art:'assets/world/wysoka-wieza.png',x:290,y:195,width:60,height:86}
 ],
 mountainLake:[
  {art:'assets/world/polnocna-obiekty.png',x:72.5,y:100,width:91,height:87,source:[76,70,533,510],label:'Mała wioska'},
  {art:'assets/world/polnocna-obiekty.png',x:1091.5,y:392,width:21,height:46,source:[848,110,189,413],label:'Kobieta'},
  {art:'assets/world/polnocna-obiekty.png',x:91,y:810,width:24,height:47,source:[206,705,233,447],label:'Samotny leśniczy'},
  {art:'assets/world/polnocna-obiekty.png',x:1453.5,y:801,width:75,height:74,source:[682,654,514,505],label:'Zamek władcy lasu'}
 ]
};

export function withLegacyMapArt(map){
 const result={...map};
 if(Object.hasOwn(portraits,map.id)){
  const lookup=portraits[map.id];
  result.npc=map.npc?.map(npc=>npc.art===undefined&&Object.hasOwn(lookup,npc.label)?
   {width:34,height:49,...lookup[npc.label],...npc}:npc);
 }
 if(map.mobs&&map.mobs.art===undefined&&Object.hasOwn(encounters,map.id)){
  result.mobs={...structuredClone(encounters[map.id]),...map.mobs};
 }
 if(map.boss&&map.id==='centralForest'&&map.boss.art===undefined){
  result.boss={art:'assets/npc/lesny-wojownik-boss.png',width:52,height:66,...map.boss};
 }
 if(map.scenery===undefined&&Object.hasOwn(scenery,map.id))result.scenery=structuredClone(scenery[map.id]);
 return result;
}
