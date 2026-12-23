// Jedyna lista formularzy Panelu Twórcy z własnym zapisem. Korzystają z niej „Zapisz wszystko”, Ctrl+S, „Opublikuj”
// i ostrzeżenie przed zamknięciem karty. Nowy przycisk „Zapisz” w content-studio.html musi tu trafić (pilnuje test).
export function creatorSections(state){
 const named=(label,name)=>name?label+' „'+name+'”':label;
 return [
  {button:'applyRaw',label:'JSON etapu',dirty:()=>state.raw()},
  {button:'save',label:named('misja',state.questName()),dirty:()=>state.quest()},
  {button:'techniqueSave',label:'technika',dirty:()=>state.technique()},
  {button:'pickupSave',label:'przedmiot na mapie (formularz)',dirty:()=>state.pickup()},
  {button:'planRulesSave',label:'plany i czipy',dirty:()=>state.plan()},
  {button:'itemSave',label:named('przedmiot',state.itemName()),dirty:()=>state.item()},
  {button:'craftSave',label:named('receptura',state.craftName()),dirty:()=>state.craft()},
  {button:'upSave',label:'ulepszanie',dirty:()=>state.upgrade()},
  {button:'smithRulesSave',label:'kowalstwo',dirty:()=>state.smith()},
  // Cząsteczki muszą stać przed edytorem łupów: inaczej ten zapisałby „world_particles”, zanim panel zgłosi konflikt.
  {button:'particleSave',label:'cząsteczki',dirty:()=>state.particles()},
  {button:'medalSave',label:'medale',dirty:()=>state.medals()},
  {button:'enemySave',label:named('przeciwnik / łupy',state.enemyName()),dirty:()=>state.enemy()},
  {button:'bossDailySave',label:'limit bossów',dirty:()=>state.bossDaily()},
  {button:'coreRuleSave',label:'parametry, handlarze, kowale i łowcy',dirty:()=>state.coreRules()},
  {button:'signRuleSave',label:'znaki',dirty:()=>state.signRules()},
  {button:'setSave',label:'sety',dirty:()=>state.sets()},
  {button:'bossSave',label:'World Bossy',dirty:()=>state.bosses()},
  {button:'groupBossSave',label:'Światowe World Bossy',dirty:()=>state.groupBosses()}
 ];
}
