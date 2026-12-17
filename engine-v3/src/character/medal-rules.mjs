// Medale: definicja w kreatorze (combat_rules "medals"), liczniki i postępy w bazie. Wspólne stałe dla serwera i kreatora.
export const medalTierNames=Object.freeze(['Brąz','Srebro','Złoto','Boski','Zniszczenia']);
// divisor: licznik trzyma minuty, a wymóg w kreatorze podaje się w godzinach.
export const medalMetrics=Object.freeze({
 kills:{label:'Zabite moby',divisor:1},
 bosses:{label:'Pokonani bossowie',divisor:1},
 tournaments:{label:'Wygrane turnieje',divisor:1},
 pvp_wins:{label:'Wygrane pojedynki PvP (arena)',divisor:1},
 train_hours:{label:'Godziny treningu (atrybuty i duch)',divisor:60},
 chat_messages:{label:'Wiadomości na czacie',divisor:1},
 pvp_damage:{label:'Obrażenia zadane w PvP',divisor:1},
 pvp_tech_damage:{label:'Obrażenia technikami w PvP',divisor:1},
 loot_items:{label:'Przedmioty zdobyte z walk',divisor:1},
 damage_taken:{label:'Wytrzymane obrażenia (bez poległych walk)',divisor:1}
});
// Klucz bonusu to klucz używany przez resztę gry (jak w przedmiotach); unit: '%' albo ''.
export const medalBonuses=Object.freeze({
 pvmAttackPct:{label:'% do obrażeń PvM',unit:'%'},
 allStatsPct:{label:'% do wszystkich statystyk',unit:'%'},
 trainingBaseBonusPercent:{label:'% do bazowej wartości treningu',unit:'%'},
 attackValuePct:{label:'% do wartości ataku',unit:'%'},
 killGold:{label:'złota za każde zabójstwo',unit:''},
 strengthPct:{label:'% do siły',unit:'%'},
 techniqueDamageBonusPct:{label:'% do obrażeń technik',unit:'%'},
 hpPct:{label:'% do zdrowia',unit:'%'},
 dropChancePct:{label:'% do szansy na drop przedmiotu',unit:'%'},
 defensePct:{label:'% do obrony',unit:'%'},
 particleDoubleChancePct:{label:'% szansy na podwójny drop cząsteczek',unit:'%'},
 particleTripleChancePct:{label:'% szansy na potrójny drop cząsteczek',unit:'%'}
});
const emptyTiers=()=>medalTierNames.map(()=>({required:0,value:0}));
const tiers=(required,value)=>required.map((r,i)=>({required:r,value:value[i]}));
const five=[1,2,3,4,5];
export const defaultMedals=Object.freeze([
 {id:'pogromca-potworow',name:'Pogromca Potworów',metric:'kills',bonus:'pvmAttackPct',tiers:tiers([1000,10000,100000,1000000,100000000],five)},
 {id:'mistrz-sztuk-walk',name:'Mistrz sztuk walk',metric:'tournaments',bonus:'allStatsPct',tiers:tiers([10,50,100,200,500],five)},
 {id:'niepokonany',name:'Niepokonany',metric:'pvp_wins',bonus:'trainingBaseBonusPercent',tiers:tiers([100,200,1000,5000,10000],five)},
 {id:'cierpliwy',name:'Cierpliwy',metric:'train_hours',bonus:'attackValuePct',tiers:tiers([100,1000,2000,5000,10000],five)},
 {id:'rozmowca',name:'Rozmówca',metric:'chat_messages',bonus:'killGold',tiers:tiers([100,1000,5000,10000,50000],five)},
 {id:'najsilniejszy',name:'Najsilniejszy',metric:'pvp_damage',bonus:'strengthPct',tiers:tiers([10000,100000,1000000,10000000,100000000],five)},
 {id:'mistrz-ki',name:'Mistrz KI',metric:'pvp_tech_damage',bonus:'techniqueDamageBonusPct',tiers:tiers([10000,100000,1000000,10000000,100000000],five)},
 {id:'weteran',name:'Weteran',metric:'bosses',bonus:'hpPct',tiers:tiers([100,500,1000,2000,5000],five)},
 {id:'poszukiwacz',name:'Poszukiwacz',metric:'loot_items',bonus:'dropChancePct',tiers:tiers([10000,20000,50000,100000,1000000],five)},
 {id:'wytrwaly',name:'Wytrwały',metric:'damage_taken',bonus:'defensePct',tiers:tiers([10000,100000,1000000,10000000,100000000],five)},
 ...['Mędrzec','Wojownik','Saiyan','Pustelnik','Żółw','Niezrównany','Błyskawica','Fala','Najwyższy','Wszechmogący'].map((name,i)=>({id:['medrzec','wojownik','saiyan','pustelnik','zolw','niezrownany','blyskawica','fala','najwyzszy','wszechmogacy'][i],name,metric:null,bonus:null,tiers:emptyTiers()}))
]);
// Medal działa dopiero, gdy ma licznik, bonus i rosnące wymagania; reszta czeka na ustawienie w kreatorze.
export function medalIsActive(m){
 if(!m.metric||!m.bonus)return false;
 let last=0;for(const t of m.tiers){if(!(t.required>last))return false;last=t.required;}
 return true;
}
export function validateMedalRules(data){
 const fail=()=>{throw Error('invalid_content_definition');};
 if(!data||typeof data!=='object'||Array.isArray(data)||Object.keys(data).some(k=>k!=='medals')||!Array.isArray(data.medals)||data.medals.length>60)fail();
 const ids=new Set();
 for(const m of data.medals){
  if(!m||typeof m!=='object'||Array.isArray(m)||Object.keys(m).some(k=>!['id','name','metric','bonus','tiers'].includes(k)))fail();
  if(typeof m.id!=='string'||!/^[a-z0-9-]{1,60}$/.test(m.id)||ids.has(m.id))fail();
  ids.add(m.id);
  if(typeof m.name!=='string'||!m.name.trim()||m.name.length>40)fail();
  if(m.metric!==null&&!Object.hasOwn(medalMetrics,m.metric))fail();
  if(m.bonus!==null&&!Object.hasOwn(medalBonuses,m.bonus))fail();
  if(!Array.isArray(m.tiers)||m.tiers.length!==medalTierNames.length)fail();
  for(const t of m.tiers){
   if(!t||typeof t!=='object'||Array.isArray(t)||Object.keys(t).some(k=>!['required','value','image'].includes(k)))fail();
   if(!Number.isSafeInteger(t.required)||t.required<0||t.required>1e13)fail();
   if(typeof t.value!=='number'||!Number.isFinite(t.value)||t.value<0||t.value>1e6)fail();
   if(t.image!==undefined&&(typeof t.image!=='string'||t.image.length>200||!/^assets\/[A-Za-z0-9_./-]+$/.test(t.image)||t.image.includes('..')))fail();
  }
 }
 return data;
}
