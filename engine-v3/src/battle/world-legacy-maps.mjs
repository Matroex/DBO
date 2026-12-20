// Snapshot of legacy world.js EXTRA_MAPS; no browser dependencies. Collision audit pending.
const TILE=32;
const EXTRA_MAPS={
 forest:{name:'Dziki Las',sizeX:30,sizeY:30,art:'assets/maps/dziki-las.png',spawn:{x:14.5*TILE,y:25.5*TILE},npc:[{x:14*TILE,y:14*TILE,label:'Genialny Żółw'},{x:22*TILE,y:21*TILE,label:'Bulma'}],mobs:{x:23*TILE,y:8*TILE,label:'Moby'},mobNames:[{name:'Dzikie zwierzę',level:5},{name:'Dzikie zwierzę (Silny)',level:8},{name:'Dzikie zwierzę (Super)',level:13}]},
 mountain:{name:'Góra Króla Lasu',sizeX:20,sizeY:15,art:'assets/maps/gora-krola-lasu.png',spawn:{x:10*TILE,y:13*TILE},npc:[{x:9*TILE,y:10*TILE,label:'Genialny Żółw'},{x:4*TILE,y:11*TILE,label:'Wędrowiec'}],mobs:{x:17*TILE,y:4*TILE,label:'Moby'},mobNames:[{name:'Zamachowiec Góry',level:20},{name:'Zamachowiec Góry (Silny)',level:25},{name:'Zamachowiec Góry (Super)',level:30}]},
 stadium:{name:'Stadion 1',sizeX:10,sizeY:10,art:'assets/maps/stadion-1.png',spawn:{x:5*TILE,y:6.5*TILE},npc:[{x:5*TILE,y:5*TILE,label:'Turniej sztuk walk'},{x:5*TILE,y:2.5*TILE,label:'Wrota stadionu'}],mobs:null,mobNames:[]},
 highTowerForest:{name:'Las Wysokiej Wieży',sizeX:20,sizeY:15,art:'assets/maps/las-wysokiej-wiezy.png',spawn:{x:10*TILE,y:11.5*TILE},npc:[],mobs:{x:17*TILE,y:13*TILE,label:'Posterunek Czerwonej Wstęgi'},mobNames:[{name:'Wojownik Czerwonej Wstęgi',level:50},{name:'Wojownik Czerwonej Wstęgi (Silny)',level:60},{name:'Wojownik Czerwonej Wstęgi (Super)',level:80}],portals:[
  {x:10*TILE,y:14.85*TILE,to:'centralForest',arrival:{x:10*TILE,y:13.25*TILE}},
  {x:10.375*TILE,y:1.2*TILE,to:'mountainLake',arrival:{x:10*TILE,y:3.2*TILE},arrivalDirection:'down'}
 ]},
 mountainLake:{name:'Północna część Lasu',sizeX:50,sizeY:30,art:'assets/maps/jezioro-pod-gorami.png',spawn:{x:3.5*TILE,y:14.2*TILE},npc:[],
  mobs:{x:24*TILE,y:9.55*TILE,label:'Wejście do jaskini',interactionBounds:{left:-78,right:72,top:-49,bottom:23}},
  mobNames:[{name:'Wojownik gór',level:55},{name:'Wojownik gór (Silny)',level:65},{name:'Wojownik gór (Super)',level:85}],
  dungeon:{x:46.8*TILE,y:4.7*TILE,label:'Wyzwanie Wysokiej Wieży',art:'assets/world/polnocna-wieza.png',width:34,height:72,source:[320,77,558,1165]},
  portal:{x:.95*TILE,y:14.55*TILE,to:'highTowerForest',arrival:{x:3.5*TILE,y:14.2*TILE},arrivalDirection:'right'}},
 mountainTown:{name:'Miasto pod Górami',sizeX:50,sizeY:28,art:'assets/maps/miasto-pod-gorami.png',
  spawn:{x:4*TILE,y:4*TILE},
  npc:[
   {x:6.8*TILE,y:5.55*TILE,label:'Podróżnik',art:'assets/npc/wedrowiec-npc.png'},
   {x:34*TILE,y:17.7*TILE,label:'Poszukiwacz skarbów',art:'assets/world/polnocna-obiekty.png',source:[206,705,233,447]}
  ],
  city:{x:42.8*TILE,y:2.15*TILE,label:'Miasto'},
  mobs:{x:43*TILE,y:23.6*TILE,label:'Ruiny pod Górami'},
  mobNames:[{name:'Strażnik ruin',level:85},{name:'Strażnik ruin (Silny)',level:90},{name:'Strażnik ruin (Super)',level:95}],
  portal:{x:48.8*TILE,y:13.55*TILE,to:'armyBase',destinationArrival:{x:48,y:43,dir:'right'}}
 },
 metropolis:{
  name:'Metropolia',sizeX:40,sizeY:20,art:'assets/world/metropolia/miasto.webp',
  spawn:{x:640,y:481},mobNames:[],
  npc:[{x:1100,y:161,label:'Handlarz',art:'assets/world/metropolia/handlarz.png'}],
  scenery:[{x:493,y:181,width:294,height:259,label:'Posiadłość Bulmy',art:'assets/world/metropolia/posiadlosc.png'}],
  blocked:[[0,0,1280,96],[0,96,116,640],[1168,96,1280,640],[0,546,1280,640]]
 },
 forestEdge:{
 "sizeX": 15.0,
 "sizeY": 16.0,
 "art": "assets/world/frontier/forestEdge.webp",
 "blocked": [
  [
   0,
   0,
   190,
   34
  ],
  [
   271,
   0,
   480,
   34
  ],
  [
   0,
   0,
   32,
   512
  ],
  [
   446,
   0,
   480,
   512
  ],
  [
   0,
   474,
   480,
   512
  ]
 ],
 "npc": [],
 "mobNames": [],
 "name": "Ubocze lasu",
 "spawn": {
  "x": 232,
  "y": 56
 },
 "boss": {
  "x": 230,
  "y": 280,
  "label": "Strażnik Lasu",
  "art": "assets/world/frontier/guardian.png"
 },
 "portal": {
  "x": 232,
  "y": 24,
  "to": "armyBase",
  "destinationArrival": {
   "x": 561,
   "y": 565
  }
 }
},
 centralSector:{
 "sizeX": 34.5,
 "sizeY": 18.0,
 "art": "assets/world/frontier/centralSector.webp",
 "blocked": [
  [
   0,
   0,
   1104,
   20
  ],
  [
   0,
   0,
   18,
   576
  ],
  [
   1088,
   0,
   1104,
   576
  ],
  [
   0,
   558,
   1047,
   576
  ],
  [
   1080,
   558,
   1104,
   576
  ],
  [
   99,
   74,
   224,
   468
  ],
  [
   224,
   74,
   850,
   144
  ],
  [
   850,
   78,
   1046,
   480
  ]
 ],
 "npc": [
  {
   "x": 499,
   "y": 192,
   "label": "Groźnie wyglądający mężczyzna",
   "art": "assets/world/frontier/man.png"
  }
 ],
 "mobNames": [
  {
   "name": "Opryszek",
   "level": 120
  },
  {
   "name": "Opryszek (Silny)",
   "level": 140
  },
  {
   "name": "Opryszek (Super)",
   "level": 160
  }
 ],
 "name": "Sektor Centralny",
 "spawn": {
  "x": 40,
  "y": 42
 },
 "mobs": {
  "x": 1028,
  "y": 65,
  "label": "Obóz opryszków",
  "art": "assets/world/frontier/tent.png",
  "interactionBounds": {
   "left": -50,
   "right": 50,
   "top": -65,
   "bottom": 28
  }
 },
 "portal": {
  "x": 1062,
  "y": 560,
  "to": "banditLand",
  "destinationArrival": {
   "x": 246,
   "y": 58
  }
 }
},
 banditLand:{
 "sizeX": 14.5,
 "sizeY": 37.5,
 "art": "assets/world/frontier/banditLand.webp",
 "blocked": [
  [
   0,
   0,
   210,
   28
  ],
  [
   276,
   0,
   464,
   28
  ],
  [
   0,
   0,
   24,
   1200
  ],
  [
   440,
   0,
   464,
   1200
  ],
  [
   0,
   1172,
   464,
   1200
  ],
  [
   108,
   126,
   440,
   260
  ],
  [
   24,
   500,
   355,
   727
  ],
  [
   148,
   880,
   440,
   1008
  ]
 ],
 "npc": [],
 "mobNames": [
  {
   "name": "Bandycka szumowina",
   "level": 125
  },
  {
   "name": "Bandycka szumowina (Silna)",
   "level": 145
  },
  {
   "name": "Bandycka szumowina (Super)",
   "level": 165
  }
 ],
 "name": "Teren Bandytów",
 "spawn": {
  "x": 246,
  "y": 58
 },
 "mobs": {
  "x": 380,
  "y": 350,
  "label": "Bandyckie szumowiny",
  "art": "assets/world/frontier/stakes.png",
  "interactionBounds": {
   "left": -50,
   "right": 50,
   "top": -65,
   "bottom": 28
  }
 },
 "scenery": [
  {
   "x": 321,
   "y": 1030,
   "width": 104,
   "height": 89,
   "label": "Bandyckie obozowisko",
   "art": "assets/world/frontier/house.png"
  }
 ],
 "portal": {
  "x": 246,
  "y": 24,
  "to": "centralSector",
  "destinationArrival": {
   "x": 1062,
   "y": 538
  }
 }
},
 armyBase:{
  name:'Baza Armii Czerwonej Wstęgi',sizeX:37.5,sizeY:19,art:'assets/world/army/terrain.webp',spawn:{x:48,y:43},
  npc:[
   {x:451,y:184,label:'Wojownik',art:'assets/world/army/warrior.png'},
   {x:1144,y:65,label:'Zbieracz materiałów',art:'assets/world/army/collector.png'}
  ],
  scenery:[
   {x:772,y:209,width:371,height:141,file:'walls.png'},
   {x:1058,y:218,width:95,height:112,file:'hq.png',label:'Kwatera główna'},
  ],
  mobs:{x:59,y:569,label:'Chata najemników',art:'assets/world/army/hut.png',interactionBounds:{left:-53,right:53,top:-59,bottom:29}},
  mobNames:[
   {name:'Najemnik Czerwonej Wstęgi',level:100},
   {name:'Najemnik Czerwonej Wstęgi (Silny)',level:110},
   {name:'Najemnik Czerwonej Wstęgi (Super)',level:120}
  ],
  portals:[
   {x:16,y:37,to:'mountainTown',destinationArrival:{x:48*TILE,y:13.55*TILE,dir:'left'}},
   {x:561,y:590,to:'forestEdge',destinationArrival:{x:232,y:56}}
  ],
  blocked:[[0,0,1200,20],[0,49,20,608],[1178,0,1200,608],[0,589,542,608],[580,589,1200,608],
   [114,95,565,153],[485,153,565,342],[108,403,1124,466]]
 },
 centralForest:{name:'Las centralny',sizeX:20,sizeY:40,art:'assets/maps/las-centralny.png',spawn:{x:10*TILE,y:36*TILE},npc:[{x:8.5*TILE,y:29.7*TILE,label:'Drwal'},{x:5.8*TILE,y:15.2*TILE,label:'Rybak'},{x:15.1*TILE,y:18.2*TILE,label:'Zagubiona Kobieta'}],mobs:{x:16.7*TILE,y:6.2*TILE,label:'Moby'},mobNames:[{name:'Leśny Wojownik',level:30},{name:'Leśny Wojownik (Silny)',level:36},{name:'Leśny Wojownik (Super)',level:41}],boss:{x:15.8*TILE,y:32.0*TILE,label:'Leśny Wojownik (Boss)'},portal:{x:10*TILE,y:1.4*TILE,to:'highTowerForest',arrival:{x:10*TILE,y:2.7*TILE}}}
};
export function legacyMapDefinitions(){return structuredClone([{id:'laguna',art:'assets/maps/laguna-mapa.png',name:'Błękitna Laguna',sizeX:48,sizeY:32,spawn:{x:22.5*TILE,y:17.2*TILE},npc:[{x:26.2*TILE,y:17.2*TILE,label:'Opiekun Laguny',questId:'lagoon-training-dummies'}],mobs:{x:6.2*TILE,y:21.2*TILE,label:'Namiot EXPowiska'},mobNames:[{name:'Kukła Treningowa',level:1}]},{id:'island',art:'assets/maps/wyspa-genialnego-zolwia.png',name:'Wyspa Genialnego Żółwia',sizeX:15,sizeY:15,spawn:{x:7.5*TILE,y:11.5*TILE},npc:[{x:9.2*TILE,y:5.6*TILE,label:'Wielki Mistrz'},{x:4.35*TILE,y:11.15*TILE,label:'Krillin',questId:'island-krillin'}],mobs:{x:10.6*TILE,y:9.1*TILE,label:'Trening'},mobNames:[{name:'Uczeń Mistrza',level:3}]},...Object.entries(EXTRA_MAPS).map(([id,map])=>({...map,id}))]);}
