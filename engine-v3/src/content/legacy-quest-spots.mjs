// Miejsca rozmów questów, które w main są wpisane w kodzie (js/world.js).
// Zasięg jak w main: 70 px Laguna, 52 px dom Mistrza, 82 px Miasto, 55 px pozostałe.
// shortcut: stałe współrzędne; przesunięcie NPC w edytorze świata nie przesuwa rozmowy.
const spot=(mapId,x,y,label,range=55)=>({mapId,x,y,label,range});
const opiekun=spot('laguna',838,550,'Opiekun Laguny',70);
const gate=spot('stadium',160,80,'Wrota stadionu');
const city=spot('mountainTown',1370,69,'Miasto',82);
const quests={
 'lagoon-training-dummies':()=>opiekun,
 'lagoon-white-belt':()=>opiekun,
 'island-master-training':()=>spot('island',294,179,'Wielki Mistrz',52),
 'island-krillin':()=>spot('island',139,357,'Krillin'),
 'forest-roshi':()=>spot('forest',448,448,'Genialny Żółw'),
 'forest-bulma':()=>spot('forest',704,672,'Bulma'),
 'mountain-roshi':()=>spot('mountain',288,320,'Genialny Żółw'),
 'mountain-wanderer':()=>spot('mountain',128,352,'Wędrowiec'),
 'central-forest-woodcutter':()=>spot('centralForest',272,950,'Drwal'),
 'central-forest-fisherman':()=>spot('centralForest',186,486,'Rybak'),
 'central-forest-lost-father':()=>spot('centralForest',483,582,'Zagubiona Kobieta'),
 'stadium-first-tournament':index=>index>=5?gate:spot('stadium',160,160,'Turniej sztuk walk'),
 'mountain-town-journey':index=>index>=2?city:spot('mountainTown',218,178,'Podróżnik'),
 'mountain-town-treasures':()=>spot('mountainTown',1088,566,'Poszukiwacz skarbów'),
 'north-forester':()=>spot('mountainLake',103,857,'Samotny leśniczy'),
};
// Te dwie przygody zapisują w etapie numer obiektu na mapie.
const props={
 'high-tower-journey':[spot('highTowerForest',120,162,'Mundurowi'),spot('highTowerForest',539,187,'Obóz'),spot('highTowerForest',320,281,'Wysoka Wieża')],
 'north-journey':[spot('mountainLake',118,187,'Mała wioska'),spot('mountainLake',1102,438,'Kobieta'),spot('mountainLake',103,857,'Samotny leśniczy'),spot('mountainLake',1491,875,'Zamek władcy lasu')],
};
export function legacyQuestSpot(questId,index,step,mapId){
 const found=Object.hasOwn(props,questId)?props[questId][step.legacySceneryIndex]:Object.hasOwn(quests,questId)?quests[questId](index):null;
 // Etap przeniesiony w edytorze na inną mapę nie dostaje starego miejsca.
 if(!found||found.mapId!==mapId)return null;
 const {x,y,label,range}=found;
 return {x,y,label,range,targetKind:null};
}
