// Miejsca rozmów questów, które w main są wpisane w kodzie (js/world.js).
// Zasięg jak w main: 70 px Laguna, 52 px dom Mistrza, 82 px Miasto, 55 px pozostałe.
// shortcut: stałe współrzędne; przesunięcie NPC w edytorze świata nie przesuwa rozmowy.
// `mark` to przesunięcie wykrzyknika względem miejsca, tak jak rysuje go main (drawQuestMark w world.js);
// bez niego klient stawia go 68 px nad miejscem (Laguna 91 px), jak nad NPC w main.
const spot=(mapId,x,y,label,range=55,mark=null)=>({mapId,x,y,label,range,mark});
// Obiekty północy i Wysokiej Wieży: wykrzyknik wisi nad wierzchem grafiki (wysokość z main).
const above=(dy)=>({dx:0,dy});
const opiekun=spot('laguna',838,550,'Opiekun Laguny',70);
const gate=spot('stadium',160,80,'Wrota stadionu',55,above(-38));
const city=spot('mountainTown',1370,69,'Miasto',82,above(-31));
const quests={
 'lagoon-training-dummies':()=>opiekun,
 'lagoon-white-belt':()=>opiekun,
 'island-master-training':()=>spot('island',294,179,'Wielki Mistrz',52,{dx:49,dy:-49}),
 'island-krillin':()=>spot('island',139,357,'Krillin',55,above(-78)),
 'forest-roshi':()=>spot('forest',448,448,'Genialny Żółw'),
 'forest-bulma':()=>spot('forest',704,672,'Bulma'),
 'mountain-roshi':()=>spot('mountain',288,320,'Genialny Żółw'),
 'mountain-wanderer':()=>spot('mountain',128,352,'Wędrowiec'),
 'central-forest-woodcutter':()=>spot('centralForest',272,950,'Drwal'),
 'central-forest-fisherman':()=>spot('centralForest',186,486,'Rybak'),
 'central-forest-lost-father':()=>spot('centralForest',483,582,'Zagubiona Kobieta'),
 'stadium-first-tournament':index=>index>=5?gate:spot('stadium',160,160,'Turniej sztuk walk',55,above(-11)),
 'mountain-town-journey':index=>index>=2?city:spot('mountainTown',218,178,'Podróżnik'),
 'mountain-town-treasures':()=>spot('mountainTown',1088,566,'Poszukiwacz skarbów'),
 'north-forester':()=>spot('mountainLake',103,857,'Samotny leśniczy',55,above(-76)),
};
// Te dwie przygody zapisują w etapie numer obiektu na mapie.
const props={
 'high-tower-journey':[spot('highTowerForest',120,162,'Mundurowi',55,above(-64)),spot('highTowerForest',539,187,'Obóz',55,above(-78)),spot('highTowerForest',320,281,'Wysoka Wieża',55,above(-102))],
 'north-journey':[spot('mountainLake',118,187,'Mała wioska',55,above(-116)),spot('mountainLake',1102,438,'Kobieta',55,above(-75)),spot('mountainLake',103,857,'Samotny leśniczy',55,above(-76)),spot('mountainLake',1491,875,'Zamek władcy lasu',55,above(-103))],
};
export function legacyQuestSpot(questId,index,step,mapId){
 const found=Object.hasOwn(props,questId)?props[questId][step.legacySceneryIndex]:Object.hasOwn(quests,questId)?quests[questId](index):null;
 // Etap przeniesiony w edytorze na inną mapę nie dostaje starego miejsca.
 if(!found||found.mapId!==mapId)return null;
 const {x,y,label,range,mark}=found;
 return {x,y,label,range,targetKind:null,...(mark?{mark}:{})};
}
