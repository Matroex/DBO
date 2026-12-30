// Napisy wymagań walk i zależności dokładnie jak w main (js/world.js i js/gm-map-editor.js).
// Wynik null = etap innego rodzaju, napis składa play.mjs.
const towerClimbs={10:'Dotrzyj na szczyt wieży',13:'Wejdź na szczyt wieży',15:'Wejdź na szczyt wieży'};
// Main odmienia te nazwy; pozostałe stoją tak, jak w danych przeciwnika.
const declined={
 'central-forest-woodcutter':{1:'Żołnierza Czerwonej Wstęgi'},
 'high-tower-journey':{1:'Żołnierza Srebrnego',5:'Generała Niebieskiego',19:'Kryminatora'},
 'mountain-town-journey':{0:'Zabójcę'}
};

// Rozpoczęta walka fabularna bez zwycięstwa: w main jest wtedy sam przycisk „Walcz”, a po wygranej w to samo miejsce
// wchodzi przycisk z napisem etapu. Dotyczy każdej walki fabularnej, także etapów z kreatora.
export const storyFightPending=q=>!!q?.started&&q.requirement==='story'&&!q.scriptedDefeat&&q.counterReady!==true;

export function questGoalView(q,{level=1,step=q?.stepIndex,won=q?.counterReady===true}={}){
 if(!q)return null;
 const line=(text,done,enemy=null,label='Wymagania: ')=>({text:label+text,done,enemy});
 // Krillin w main nie ma kafelka wymagań, tylko wiersz „Przeciwnik: Krillin 🔍”.
 if(q.id==='island-krillin')return {text:'',done:false,enemy:'line'};
 if(q.id==='island-master-training'){
  if(q.requirement==='kill')return line('Pokonaj uczniów mistrza '+Math.min(q.count,Number(q.counter??0))+'/'+q.count,q.requirementReady===true,null,'');
  if(q.requirement==='quest-victory')return line('Krillin: '+(q.requirementReady===true?'pokonany':'niepokonany'),q.requirementReady===true,null,'');
  if(q.requirement==='level')return line('Poziom '+level+' / '+q.count,level>=q.count,null,'');
 }
 const progress=' ('+(won?1:0)+'/1)';
 if(q.requirement==='story'){
  const name=declined[q.id]?.[step]??q.enemy?.name??'przeciwnika fabularnego';
  if(q.id==='stadium-first-tournament')return line('Pokonaj '+name,won,'inline');
  return line('Pokonaj '+name+progress,won,'card',q.id==='central-forest-woodcutter'?'Wymogi: ':undefined);
 }
 if(q.requirement==='quest')return line('Ukończ „'+(q.requiredQuestName??'Brak zadania')+'” ('+(q.requirementReady===true?1:0)+'/1)',q.requirementReady===true);
 if(q.requirement==='climb')return line((towerClimbs[step]??'Ukończ wspinaczkę')+progress,won);
 if(q.requirement==='catch-monkey')return line('Złap małpę'+progress,won);
 if(q.requirement==='hit-grasshopper')return line('Uderz pasikonika młotkiem'+progress,won);
 return null;
}
