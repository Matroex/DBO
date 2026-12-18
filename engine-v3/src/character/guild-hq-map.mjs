// Kwatera gildii: jedna wbudowana mapa 30×30 (statek-baza). Każda gildia ma w niej własny świat (obecność filtrowana po gildii).
// Zmiana wyglądu wymaga zmiany kodu; mapa nie należy do edytora ani do publikacji świata.
export const hqMapId='kwatera';
const T=32,N=30,SIZE=N*T;
export const hqSpawn=Object.freeze({x:480,y:784});
const art=name=>'assets/ui/map-editor/space410/'+name+'.png';
const person=name=>'assets/ui/map-editor/npc/'+name+'.png';
// Kafle: 35 kosmos, 31 metal, 46 pokład stacji, 45 płyty hangaru, 25 ciemna posadzka.
function tiles(){
 const out=Array(N*N).fill(31);
 const fill=(x1,y1,x2,y2,tile)=>{for(let y=y1;y<y2;y++)for(let x=x1;x<x2;x++)out[y*N+x]=tile;};
 fill(2,2,28,10,45);            // hangar statków
 fill(13,10,17,28,46);fill(2,11,28,13,46); // korytarze
 fill(2,13,9,21,25);            // kwatery mieszkalne
 fill(22,7,28,18,25);           // centrum dowodzenia
 fill(18,19,27,26,46);          // sala ćwiczeń (członkowie gildii)
 fill(3,21,10,27,45);           // arena bossa
 for(let y=0;y<N;y++)for(let x=0;x<N;x++)if(x<2||y<2||x>=N-2||y>=N-2)out[y*N+x]=35;
 return out;
}
const item=(name,x,y,width,height,label='')=>({x,y,width,height,art:art(name),label,placementTool:'decoration'});
const scenery=[
 item('okret-flagowy-freezera',330,70,300,219,'Okręt flagowy'),
 item('statek-grawitacyjny',88,78,150,185,'Statek grawitacyjny'),
 item('kapsula-saiyan',700,92,90,95),item('otwarta-kapsula-saiyan',800,140,96,85),
 item('kontener-zapasow',262,250,86,59),item('kontener-zapasow',640,262,86,59),
 item('koja-pokladowa',74,424,110,63),item('koja-pokladowa',74,510,110,63),item('koja-pokladowa',74,596,110,63),
 item('panel-scienny',760,232,130,99),item('pulpit-nawigacyjny',742,400,140,82,'Centrum dowodzenia'),item('rdzen-reaktora',790,490,84,83),
 item('platforma-grawitacyjna',602,648,240,128),
 item('sluza-zamknieta',415,800,130,96,'Śluza'),
 item('lampy-alarmowe',356,620,52,42),item('lampy-alarmowe',552,620,52,42),
 item('sterownik-grawitacji',292,700,52,67),item('iluminator',254,66,66,43)
];
// Autorskie postacie z biblioteki kreatora (bez bohaterów Dragon Balla).
const npc=[['zwiadowczyni-imperium',618,372,'Zwiadowczyni'],['badacz-grawitacji',346,372,'Badacz grawitacji'],['kronikarz-chmur',720,452,'Kronikarz'],['straznik-poludnika',212,348,'Strażnik południka'],['uzdrowicielka-lotosu',226,520,'Uzdrowicielka'],['ogrodniczka-gwiazd',282,586,'Ogrodniczka gwiazd'],['przewoznik-eteru',566,826,'Przewoźnik eteru']]
 .map(([name,x,y,label])=>({x,y,label,art:person(name),questId:'',placementTool:'library-npc',questMarker:false}));
// Ściany i podstawy dużych obiektów: [x1,y1,x2,y2].
const blocked=[[0,0,SIZE,64],[0,SIZE-64,SIZE,SIZE],[0,64,64,SIZE-64],[SIZE-64,64,SIZE,SIZE-64],
 [360,150,600,268],[112,150,216,250],[704,110,892,200],[764,250,886,320],[752,418,876,476],[800,510,866,566],
 [78,436,178,482],[78,522,178,568],[78,608,178,654],[268,262,344,304],[646,274,722,316]];
export function hqMap(){
 return {
  map:{id:hqMapId,name:'Kwatera gildii',sizeX:N,sizeY:N,spawn:{...hqSpawn},blocked:[],portals:[],terrain:{version:1,tiles:tiles()},scenery:structuredClone(scenery),npc:structuredClone(npc),
   mobs:{x:722,y:706,label:'Expowisko',art:'',encounterIds:['kwatera:mob:0']},
   boss:{x:204,y:760,label:'Boss',art:art('freezer'),width:68,height:98,encounterIds:['kwatera:boss']}},
  geometry:{width:SIZE,height:SIZE,blocked:blocked.map(r=>[...r]),complete:true}
 };
}
