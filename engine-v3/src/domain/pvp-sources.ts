import {type LootBonus,effectiveDropChance} from './loot.js';
import {rollPiece} from './pvp-jewelry.js';

// Explicit sources from the approved world. New encounters get no implicit drops.
// `level` must still match the mob, except for the racial pieces: those follow the mob id, so a level edit in the creator keeps them.
export const sources:Readonly<Record<string,{mapId:string,level:number,items:string[]}>>={
  'island:mob:0': {mapId:'island',level:3,items:["pvp-ziemianin-1-opaska","ruda-z-planety-m2","was-olbrzymiego-suma-plus","nanowlokno-tsufulian","kwas-saibamena-plus","magiczny-kij"]},
  'forest:mob:0': {mapId:'forest',level:5,items:["pvp-saiyan-1-rekawice","roza-z-aury-rose-plus","plytka-skorupy-zolwia","kwiat-smoczego-oddechu-plus","owoc-rajskiego-drzewa-plus","pvp-majin-1-zbroja"]},
  'forest:mob:1': {mapId:'forest',level:8,items:["okruch-areny-turnieju-mocy-plus","kreg-olbrzymiego-weza","odlamek-pancerza-tamagamiego","odlamany-jelec-miecza-z-plus"]},
  'forest:mob:2': {mapId:'forest',level:15,items:["pvp-1-kolczyki","skorupa-jaja-dinozaura-plus","zab-pustynnego-wilka","nasiona-saibamenow","mroczny-bicz"]},
  'mountain:mob:0': {mapId:'mountain',level:15,items:["pvp-1-buty","zuwacz-bestii-z-vampy","absorber-energii-androida","nasiono-swietego-drzewa"]},
  'mountain:mob:1': {mapId:'mountain',level:20,items:["pvp-ziemianin-1-pas","piasek-komnaty-ducha-i-czasu-plus","luska-rzecznego-smoka","cewka-komory-grawitacyjnej-plus"]},
  'mountain:mob:2': {mapId:'mountain',level:25,items:["pvp-1-pierscien","was-olbrzymiego-suma","zarodek-z-inkubatora","czulki-nameczanskiej-zaby-plus","ostrze-zniewolenia","pvp-nameczanin-1-pas"]},
  'centralforest:mob:0': {mapId:'centralForest',level:30,items:["pvp-1-naszyjnik","rdzen-slonecznego-smoka","lisc-wachlarzowca-plus","szczypce-kraba-olbrzyma-plus"]},
  'hightowerforest:mob:0': {mapId:'highTowerForest',level:30,items:["platki-wisni-z-turnieju","rog-smoka-porungi-plus","fragment-trzeciego-oka-plus","zywica-z-planety-vegeta","zuwacz-bestii-z-vampy-plus"]},
  'centralforest:mob:1': {mapId:'centralForest',level:35,items:["pvp-ziemianin-1-rekawice","szyszka-wysokogorska","kwiat-wody-bogow","luska-lodowego-smoka-plus"]},
  'hightowerforest:mob:1': {mapId:'highTowerForest',level:35,items:["fragment-maski-generala-rilldo","roza-z-aury-rose","nanowlokno-tsufulian-plus","luska-lodowego-smoka","pvp-demon-mrozu-1-opaska"]},
  'centralforest:mob:2': {mapId:'centralForest',level:40,items:["kwas-saibamena","glina-ze-smoczej-figurki","jagody-z-gory-ognia","rozgwiazda-z-namek","pvp-majin-1-pas"]},
  'hightowerforest:mob:2': {mapId:'highTowerForest',level:40,items:["pvp-saiyan-1-zbroja","koralowiec-z-wyspy-zolwia","lisc-wachlarzowca","perla-z-morz-namek","kij-mistrza-wierzy"]},
  'mountainlake:mob:0': {mapId:'mountainLake',level:40,items:["pletwa-latajacej-ryby","strzep-futra-ba","rog-triceratopsa","oko-robota-strazniczego-plus","szyszka-wysokogorska-plus"]},
  'mountainlake:mob:1': {mapId:'mountainLake',level:45,items:["pvp-saiyan-1-opaska","soczewka-kapsuly-desantowej-plus","skamieniala-kropla-sliny-dabury","kadzidlo-z-palacu-enmy","pvp-nameczanin-1-zbroja"]},
  'mountaintown:mob:0': {mapId:'mountainTown',level:45,items:["fragment-trzeciego-oka","kolec-olbrzymiego-jeza-plus","puch-magicznego-dywanu","blona-skrzydla-cyborga","odlamek-kachinu"]},
  'armybase:mob:0': {mapId:'armyBase',level:50,items:["pvp-50-buty","masa-regeneracyjna-majina-plus","plytka-biopancerza-cella-plus","iskra-zniszczenia-plus"]},
  'mountainlake:mob:2': {mapId:'mountainLake',level:50,items:["pazur-niedzwiedzia-bandyty","odlamek-szkla-z-planety-vampa-plus","rog-triceratopsa-plus","owoc-drzewa-kaioshinow"]},
  'mountaintown:mob:1': {mapId:'mountainTown',level:50,items:["kropla-plynnego-metalu-baby","sztuczne-sciegno-plus","smiglo-robota-zwiadowczego-plus","pioro-anielskiej-aury-plus","pvp-demon-mrozu-1-pas"]},
  'armybase:mob:1': {mapId:'armyBase',level:55,items:["pvp-ziemianin-1-zbroja","grzyb-przemiany","kora-drzewa-ajisa-plus","kiel-tyranozaura-plus","odlamek-pierscienia-czasu"]},
  'mountaintown:mob:2': {mapId:'mountainTown',level:55,items:["pvp-49-naszyjnik","owoc-rajskiego-drzewa","kiel-tyranozaura","skala-z-planety-krola-kaio-plus","krwawe-ostrze","pvp-majin-1-opaska"]},
  'armybase:mob:2': {mapId:'armyBase',level:60,items:["kwiat-smoczego-oddechu","ped-bambusa-pustelnika","okruch-areny-turnieju-mocy","ped-bambusa-pustelnika-plus","pylek-kwiatu-z-krolestwa-demonow-plus","pvp-demon-mrozu-1-zbroja"]},
  'centralsector:mob:0': {mapId:'centralSector',level:60,items:["pvp-49-kolczyki","kolec-olbrzymiego-jeza","nasiona-saibamenow-plus","kreg-olbrzymiego-weza-plus","czulki-nameczanskiej-zaby","pvp-nameczanin-1-rekawice"]},
  'banditland:mob:0': {mapId:'banditLand',level:65,items:["strak-fasoli-zen","zab-pustynnego-wilka-plus","platki-wisni-z-turnieju-plus"]},
  'centralsector:mob:1': {mapId:'centralSector',level:65,items:["korzen-z-gory-paozu","sadzonka-ajisy","fragment-maski-generala-rilldo-plus","przekaznik-armii-czerwonej-wstegi"]},
  'banditland:mob:1': {mapId:'banditLand',level:70,items:["pvp-70-buty","pvp-saiyan-1-pas","pioro-ognistego-ptaka","filtr-komory-leczniczej","jedwab-z-szat-kaio","bicz-demona"]},
  'centralsector:mob:2': {mapId:'centralSector',level:70,items:["soczewka-kapsuly-desantowej","glina-ze-smoczej-figurki-plus","kora-drzewa-ajisa","futro-wielkiej-malpy-plus"]},
  'banditland:mob:2': {mapId:'banditLand',level:75,items:["kropla-plynnego-metalu-baby-plus","ciern-diabelskiej-rozy","zadlo-pustynnego-skorpiona-plus","rog-smoka-porungi"]},
  'nowa-mapa-3:mob:0': {mapId:'nowa-mapa-3',level:80,items:["odlamek-kachinu-plus","luska-z-wezowej-drogi","pioro-ognistego-ptaka-plus","zadlo-pustynnego-skorpiona"]},
  'nowa-mapa-4:mob:0': {mapId:'nowa-mapa-4',level:80,items:["sadzonka-ajisy-plus","korzen-z-gory-paozu-plus","piasek-komnaty-ducha-i-czasu","zywica-z-planety-vegeta-plus"]},
  'nowa-mapa-3:mob:1': {mapId:'nowa-mapa-3',level:85,items:["strak-fasoli-zen-plus","pioro-anielskiej-aury","kropla-magicznego-nektaru","wylinka-cella"]},
  'nowa-mapa-4:mob:1': {mapId:'nowa-mapa-4',level:85,items:["atrament-z-ksiegi-wyrokow-plus","perla-z-morz-namek-plus","krysztal-czasu-plus","plytka-skorupy-zolwia-plus","pvp-demon-mrozu-1-rekawice"]},
  'nowa-mapa-6:mob:0': {mapId:'nowa-mapa-6',level:85,items:["miazsz-pustynnego-kaktusa-plus","rozgwiazda-z-namek-plus","plytka-biopancerza-cella","rdzen-nieskonczonej-energii-plus","pvp-nameczanin-1-opaska"]},
  'nowa-mapa-7:mob:0': {mapId:'nowa-mapa-7',level:85,items:["luska-super-smoka-plus","probka-plynu-regeneracyjnego","chityna-robaka-fuzji"]},
  'nowa-mapa-3:mob:2': {mapId:'nowa-mapa-3',level:90,items:["pvp-49-pierscien","szczypce-kraba-olbrzyma","krysztal-czasu","puch-magicznego-dywanu-plus","czaszka-pterodaktyla-plus"]},
  'nowa-mapa-4:mob:2': {mapId:'nowa-mapa-4',level:90,items:["esencja-cukrowej-przemiany","fragment-kokonu-buu-plus","kropla-magicznego-nektaru-plus","esencja-cukrowej-przemiany-plus"]},
  'nowa-mapa-6:mob:1': {mapId:'nowa-mapa-6',level:90,items:["owoc-drzewa-kaioshinow-plus","skala-z-planety-krola-kaio","przegub-androida-plus"]},
  'nowa-mapa-7:mob:1': {mapId:'nowa-mapa-7',level:90,items:["pletwa-latajacej-ryby-plus","luska-z-wezowej-drogi-plus","odlamany-jelec-miecza-z"]},
  'nowa-mapa-6:mob:2': {mapId:'nowa-mapa-6',level:95,items:["wosk-pieczeci-czarnoksieznika-plus","smiglo-robota-zwiadowczego","przegub-androida","absorber-energii-androida-plus","ostrze-krola","pvp-majin-1-rekawice"]},
  'nowa-mapa-7:mob:2': {mapId:'nowa-mapa-7',level:95,items:["jagody-z-gory-ognia-plus","futro-wielkiej-malpy","ogniwo-maszyny-czasu-plus","atrament-z-ksiegi-wyrokow","bicz-czerwonego-sznura-losu"]},
  'palac-wszechmogacego-szkic:mob:0': {mapId:'palac-wszechmogacego-szkic',level:100,items:["pvp-100-buty","pvp-ziemianin-100-rekawice","nasiono-swietego-drzewa-plus","plyta-grzbietowa-stegozaura","strzep-futra-ba-plus","pvp-nameczanin-100-pas","pvp-majin-100-zbroja","pvp-demon-mrozu-100-rekawice","pvp-demon-mrozu-100-pas"]},
  'palac-wszechmogacego-szkic:mob:1': {mapId:'palac-wszechmogacego-szkic',level:105,items:["pvp-saiyan-100-pas","sok-z-nameczanskiej-agawy-plus","wylinka-cella-plus","wosk-pieczeci-czarnoksieznika","pvp-nameczanin-100-zbroja","pvp-majin-100-rekawice","pvp-majin-100-opaska","pvp-demon-mrozu-100-opaska"]},
  'palac-wszechmogacego-szkic:mob:2': {mapId:'palac-wszechmogacego-szkic',level:110,items:["pvp-saiyan-100-zbroja","kamien-z-areny-zaswiatow","kwiat-wody-bogow-plus","kij-wladcy","pvp-nameczanin-100-rekawice","pvp-nameczanin-100-opaska","pvp-majin-100-pas","pvp-demon-mrozu-100-zbroja"]},
};

// Legacy racial weapon IDs do not use the pvp- prefix. Only these nine can drop.
const weaponRates=new Map<string,number>([
  ['magiczny-kij', 0.01],
  ['mroczny-bicz', 0.01],
  ['ostrze-zniewolenia', 0.01],
  ['kij-mistrza-wierzy', 0.005],
  ['krwawe-ostrze', 0.005],
  ['bicz-demona', 0.005],
  ['kij-wladcy', 0.001],
  ['ostrze-krola', 0.001],
  ['bicz-czerwonego-sznura-losu', 0.001]
]);

// Rare loot scales relatively. A 20% bonus turns 0.01% into 0.012%.
const racial=/^pvp-(nameczanin|majin|demon-mrozu)-/;
export function pvpDrops(mapId:string,id:string,level:number,bonus?:LootBonus){
 const source=Object.hasOwn(sources,id)?sources[id]:undefined;
 if(!source||source.mapId!==mapId)return [];
 const relativePct=bonus?bonus.gearPct+bonus.chipPct+bonus.spiritPct+(bonus.relativePct??0):0;
 return source.items.filter(itemId=>source.level===level||racial.test(itemId)).map(itemId=>{
  const base=weaponRates.get(itemId)??(itemId.endsWith("-buty")?0.001:/^pvp-[0-9]/.test(itemId)?0.1:itemId.startsWith('pvp-')||itemId.endsWith('-plus')?0.01:0.05);
  return {itemId,quantity:1,chancePct:effectiveDropChance(base,{gearPct:0,chipPct:0,spiritPct:0,doublePct:0,relativePct})};
 });
}

export function rollPvpDrops(mapId:string,id:string,level:number,random:()=>number,bonus?:LootBonus){
 const drops=[];
 for(const {itemId,chancePct} of pvpDrops(mapId,id,level,bonus)){
  if(random()>=chancePct/100)continue;
  drops.push(itemId.startsWith('pvp-')||weaponRates.has(itemId)?rollPiece(itemId,random):{definitionId:itemId,qualityId:'common',quantity:1});
 }
 if(drops.length&&bonus&&bonus.doublePct>0&&random()*100<bonus.doublePct){
  for(const drop of drops)drop.quantity*=2;
 }
 return drops;
}
