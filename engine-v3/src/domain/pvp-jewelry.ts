import {mythicMaterials} from './mythic-materials.js';
import {weaponMaterials} from './pvp-weapons.js';
import {bootMaterials} from './pvp-boots.js';
import {gearMaterials} from './pvp-gear.js';
export const jewelryMaterials:Readonly<Record<string,readonly string[]>>={
  "pvp-1-naszyjnik": ["plytka-skorupy-zolwia","koralowiec-z-wyspy-zolwia","luska-rzecznego-smoka"],
  "pvp-1-kolczyki": ["szczypce-kraba-olbrzyma","pletwa-latajacej-ryby","was-olbrzymiego-suma"],
  "pvp-1-pierscien": ["ped-bambusa-pustelnika","strak-fasoli-zen","korzen-z-gory-paozu"],
  "pvp-49-naszyjnik": ["pazur-niedzwiedzia-bandyty","zab-pustynnego-wilka","kolec-olbrzymiego-jeza"],
  "pvp-49-kolczyki": ["kwiat-wody-bogow","lisc-wachlarzowca","grzyb-przemiany"],
  "pvp-49-pierscien": ["szyszka-wysokogorska","owoc-rajskiego-drzewa","platki-wisni-z-turnieju"],
  "pvp-99-naszyjnik": ["perla-z-morz-namek","rog-smoka-porungi","glina-ze-smoczej-figurki"],
  "pvp-99-kolczyki": ["kora-drzewa-ajisa","sadzonka-ajisy","sok-z-nameczanskiej-agawy"],
  "pvp-99-pierscien": ["czulki-nameczanskiej-zaby","rozgwiazda-z-namek","nasiono-swietego-drzewa"],
  "pvp-149-naszyjnik": ["kreg-olbrzymiego-weza","luska-z-wezowej-drogi","zadlo-pustynnego-skorpiona"],
  "pvp-149-kolczyki": ["ciern-diabelskiej-rozy","kwas-saibamena","wylinka-cella"],
  "pvp-149-pierscien": ["plytka-biopancerza-cella","blona-skrzydla-cyborga","nasiona-saibamenow"],
  "pvp-200-naszyjnik": ["futro-wielkiej-malpy","zywica-z-planety-vegeta","soczewka-kapsuly-desantowej"],
  "pvp-200-kolczyki": ["cewka-komory-grawitacyjnej","rdzen-nieskonczonej-energii","absorber-energii-androida"],
  "pvp-200-pierscien": ["odlamek-szkla-z-planety-vampa","zuwacz-bestii-z-vampy","strzep-futra-ba"],
  "pvp-400-naszyjnik": ["kadzidlo-z-palacu-enmy","atrament-z-ksiegi-wyrokow","kwiat-z-zaswiatow"],
  "pvp-400-kolczyki": ["kamien-z-areny-zaswiatow","nic-z-plaszcza-demona","wosk-pieczeci-czarnoksieznika"],
  "pvp-400-pierscien": ["skala-z-planety-krola-kaio","jedwab-z-szat-kaio","piasek-komnaty-ducha-i-czasu"],
  "pvp-500-naszyjnik": ["owoc-drzewa-kaioshinow","odlamek-kachinu","odlamany-jelec-miecza-z"],
  "pvp-500-kolczyki": ["roza-z-aury-rose","iskra-zniszczenia","pioro-anielskiej-aury"],
  "pvp-500-pierscien": ["krysztal-czasu","odlamek-pierscienia-czasu","luska-super-smoka"]
};

export function pvpChance(step:number,bonus:number){
 const base=[90,85,80,70,60,40,35,30,20,10][step-1]??(12-step)*5;
 return Math.max(0,Math.min(100,base+bonus));
}
export function jewelryCost(id:string,step:number){
 const gear=Object.hasOwn(mythicMaterials,id)?mythicMaterials[id]:Object.hasOwn(gearMaterials,id)?gearMaterials[id]:Object.hasOwn(bootMaterials,id)?bootMaterials[id]:Object.hasOwn(weaponMaterials,id)?weaponMaterials[id]:undefined;
 if(!gear&&!Object.hasOwn(jewelryMaterials,id))return null;
 const pair=(step-5)*2;
 const ingredients=gear?(step<5?[]:step<9?gear.slice(pair,pair+2):gear.slice(8)):jewelryMaterials[id]!.slice(0,step<5?0:step<9?2:3);
 const dust=[3,4,5,6,10,10,15,20][step-1]??step+16;
 const count=step>=9?step-8:Math.max(1,step-5);
 return [{id:'dragon-ball-dust',count:dust},...ingredients.map(id=>({id,count}))];
}
export function rollPiece(definitionId:string,random:()=>number){
 const upgradeLevel=random()<.01?4:random()<.05?3:random()<.20?2:random()<.50?1:0;
 const qualityId=random()<.00001?'legendary':random()<.01?'rare':random()<.50?'uncommon':'common';
 return {definitionId,quantity:1,qualityId,upgradeLevel};
}
