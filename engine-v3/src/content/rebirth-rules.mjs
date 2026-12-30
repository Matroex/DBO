// [T-008] Odrodzenie, ściana poziomu i Boska presja. Kreator → Parametry gry → Odrodzenie.
// Przy wyłączniku (albo braku definicji) gra działa jak bez tego systemu: wywołujący dostaje rules=null.

// state: cel liczy się ze stanu w chwili kliknięcia; reszta to liczniki (przy 1. odrodzeniu cały dorobek, potem od poprzedniego).
/** @type {[string,string,string,{goal:number,state?:boolean,max?:number}][]} */
const categoryRows=[
 ['trainings','Spędzone godziny na treningu','bazowej wartości treningu',{goal:30}],
 ['mobs','Zabite moby','EXP z mobów',{goal:50000}],
 ['pvmPoints','Punkty PvM','Zenkai Power',{goal:50000}],
 ['overLevel','Poziom ponad ścianę','całego EXP',{goal:10,state:true}],
 ['power','Moc postaci','ataku',{goal:1000000,state:true}],
 ['pvpWins','Wygrane PvP','ataku w PvP',{goal:200}],
 ['fame','Chwała','obrony w PvP',{goal:2000}],
 ['crafted','Wytworzony ekwipunek','zniżki materiałów u kowala',{goal:100}],
 ['worldBosses','World Bossy','obrażeń w bossów',{goal:30}],
 ['plus9','Przedmioty na +9','szansy ulepszenia',{goal:20}],
 ['loot','Zdobyte przedmioty','szansy dropu',{goal:5000}],
 ['miniBalls','Miniaturowe Smocze Kule','szansy na miniaturową kulę',{goal:100}],
 ['orbLevel','Poziom Kuli KI','Energii KI',{goal:20,state:true,max:50}],
 ['orbPower','Moc Kuli KI','dropu cząsteczek KI',{goal:300,state:true}],
 ['spirit','Rozwój duchowy','szansy na punkt rozwoju',{goal:10,state:true,max:36}],
 ['frags','Fragi','obrażeń krytycznych',{goal:100}],
 ['fish','Ryby','złota',{goal:500}],
 ['towerFloors','Piętra Wieży Mocy','HP',{goal:50}]
];
export const rebirthCategories=Object.freeze(categoryRows.map(([id,label,bonus,extra])=>Object.freeze({id,label,bonus,state:false,...extra})));
export const rebirthCategory=id=>rebirthCategories.find(c=>c.id===id);

// Drzewko Odrodzenia: 16 węzłów w każdej ścieżce, odblokowywanych po kolei. Węzeł 1 to Zenkai Power z walk PvM,
// reszta czeka na umiejętności od właściciela. Węzeł bez efektu, wartości albo kosztu nie jest do kupienia.
export const treePaths=Object.freeze([['intelligence','Inteligencja'],['ki','Energia KI'],['strength','Siła'],['speed','Szybkość'],['endurance','Wytrzymałość']]);
export const treeNodeCount=16;
// [T-009] Efekty ścieżki Energii KI (węzły 4–16; 11 działa w treningu).
export const kiEffects=Object.freeze([['kiZap','Porażenie KI (siła: szansa %; dodatkowa: % KI obrażeń; koszt: % maks. KI)'],['kiAttack','Ataki + % KI'],['kiShare','% KI rozdzielony na pozostałe statystyki'],['kiIgnore','% obrażeń technik pomija redukcję technik'],['kiEndurance','Wytrzymałość + % KI'],['kiMind','Inteligencja przeciwnika − % KI'],['kiDrain','Wyssanie KI (siła: szansa %; dodatkowa: % wyssanej KI; koszt: punkty KI)'],['kiTraining','Trening KI + %'],['kiAura','Przewaga KI odbiera statystyki (siła: ile statystyk; dodatkowa: limit % statystyki)'],['kiDisintegrate','Dezintegracja (siła: % maks. HP na turę; dodatkowa: szansa %)'],['kiAwaken','Zwiększone KI na start (siła: szansa %; dodatkowa: o ile % rośnie KI)'],['kiDominance','Baza technik za 1% przewagi KI (siła: 1. poziom; dodatkowa: limit % przewagi)'],['kiOverload','Przeładowanie KI (siła: szansa %; dodatkowa: premia % technik; koszt: % aktualnej KI)']]);
// [T-011] Efekty ścieżki Wytrzymałości (węzły 4–16; 14 działa w treningu).
export const endEffects=Object.freeze([['endWave','Fala Uderzeniowa (siła: szansa %; dodatkowa: % wytrzymałości jako obrażenia na turę; koszt: punkty KI)'],['endStrength','Siła + % wytrzymałości'],['endReflect','% otrzymanych obrażeń odbity'],['endStone','% pozostałych statystyk przechodzi w wytrzymałość'],['endDrain','Leczenie % zadanych obrażeń'],['endBastion','Obrona i HP za 1% przewagi wytrzymałości (siła: % za 1%; dodatkowa: limit % przewagi)'],['endRegen','Regeneracja (siła: % maks. HP; koszt: punkty KI)'],['endMountain','% różnicy wytrzymałości do wszystkich statystyk'],['endWill','Zwiększona wytrzymałość na start (siła: szansa %; dodatkowa: o ile % rośnie)'],['endSecond','Drugi Oddech (siła: % maks. HP; dodatkowa: próg % HP)'],['endTraining','Trening wytrzymałości + %'],['endFury','Furia (siła: % ataku; dodatkowa: za każde tyle % straconego HP)'],['endCharge','Ostatni Szturm (siła: % obrony w atak; dodatkowa: liczba tur; koszt: punkty KI)']]);
// [T-012] Efekty ścieżki Siły (węzły 4–16; 14 działa w treningu).
export const strEffects=Object.freeze([['strCrush','Miażdżący Cios (siła: szansa %; dodatkowa: % zniszczonej obrony; koszt: punkty KI)'],['strVigor','Zdrowie za 1 punkt przewagi siły'],['strWeak','Słaby Punkt (siła: o ile % zadanych obrażeń rośnie rana)'],['strTwin','Podwójne Uderzenie (siła: szansa %; dodatkowa: ile dodatkowych ciosów)'],['strFrenzy','Furia Wojownika (siła: szansa %; dodatkowa: o ile % rosną wszystkie statystyki)'],['strWrath','Gniew (siła: % obrażeń; dodatkowa: za każde tyle % straconego HP)'],['strDaze','Przytłoczenie (siła: szansa %; dodatkowa: liczba tur bez ciosu; koszt: punkty KI)'],['strGiant','Obrażenia krytyczne %, gdy siła > wytrzymałość + inteligencja wroga'],['strSurge','Przypływ Mocy (siła: szansa %; dodatkowa: o ile % rośnie siła)'],['strFinish','Dobicie (siła: próg % HP)'],['strTraining','Trening siły + %'],['strThird','Trzeci Cios (siła: % pozostałego HP celu; dodatkowa: co który trafiony atak)'],['strRage','Szał (siła: próg % HP; dodatkowa: liczba tur; koszt: punkty KI)']]);
// [T-013] Efekty ścieżki Szybkości (węzły 4–16; 14 działa w treningu).
export const spdEffects=Object.freeze([['spdStrike','Błyskawiczny Cios (siła: stałe obrażenia; dodatkowa: % szybkości doliczane; koszt: punkty KI)'],['spdCounter','Kontra po uniku (siła: % szybkości)'],['spdMomentum','Pęd Siły (siła: % przewagi szybkości dodawane do siły i KI)'],['spdLastDodge','Drugi rzut na unik (siła: o ile punktów % niższy próg; dodatkowa: próg bazowy % szansy)'],['spdWind','Wiatr w Nogach (siła: % statystyk za 1% przewagi szybkości; dodatkowa: limit % przewagi)'],['spdFlurry','Seria Ciosów (siła: ile ciosów; dodatkowa: co który atak)'],['spdConfuse','Dezorientacja (siła: szansa %; dodatkowa: liczba tur bez ciosu; koszt: punkty KI)'],['spdTempo','% statystyk i bonusów zabrane wrogowi'],['spdBurst','Zryw (siła: szansa %; dodatkowa: o ile % rośnie szybkość)'],['spdReply','Odpowiedź po uniku (siła: % ataku)'],['spdTraining','Trening szybkości + %'],['spdBlade','Ostrze Pędu (siła: % szybkości doliczane do obrażeń)'],['spdPerfect','Nienaganny Unik (siła: szansa %; dodatkowa: liczba tur; koszt: punkty KI)']]);
// [T-014] Efekty ścieżki Inteligencji (węzły 4–16; 14 działa w treningu).
export const intEffects=Object.freeze([['intMirror','Obrócona Siła (siła: % obrażeń wracających do wroga; dodatkowa: za każde tyle % przewagi jeden atak; koszt: punkty KI)'],['intShield','Zdrowie i obrona za 1 punkt przewagi inteligencji'],['intBonus','Twoje bonusy + punkty procentowe'],['intFirst','Pierwszy ruch i % obrażeń za 1% przewagi inteligencji (dodatkowa: limit % przewagi)'],['intSteal','Przechwycenie (siła: szansa %)'],['intGenius','Punkty pozostałych statystyk za 1 punkt przewagi inteligencji'],['intStance','Dumna Postawa (siła: % inteligencji jako obrażenia; dodatkowa: ile tur traci wróg; koszt: punkty KI)'],['intDuel','Sam na sam: bonusy wroga − punkty procentowe'],['intInsight','Olśnienie (siła: szansa %; dodatkowa: o ile % rośnie inteligencja)'],['intRead','Szansa (%), że cios we mnie nie trafi'],['intTraining','Trening inteligencji + %'],['intLast','Ostatnia Myśl (siła: % śmiertelnych obrażeń odbitych)'],['intParalyze','Paraliż (siła: o ile % słabnie wróg; koszt: punkty KI)']]);
export const treeEffects=Object.freeze([['zenkaiPvm','Szansa na Zenkai Power po walce PvM (%)'],...rebirthCategories.map(c=>[c.id,'Bonus do '+c.bonus+' (%)']),...kiEffects,...endEffects,...strEffects,...spdEffects,...intEffects]);
// Domyślne nazwy węzłów 2–16 (właściciel, task 6jGxM8rRHJvfQ9hH); edytowalne w kreatorze.
const nodeNames={
 strength:'Lekcje Walki,Twardy Trening,Miażdżący Cios,Żywotność Olbrzyma,Słaby Punkt,Podwójne Uderzenie,Furia Wojownika,Gniew Rannego,Przytłoczenie,Siła Olbrzyma,Przypływ Mocy,Dobicie,Trening Siłacza,Trzeci Cios,Szał',
 speed:'Lekcje Pędu,Lekki Trening,Błyskawiczny Cios,Kontra,Pęd Siły,Unik w Ostatniej Chwili,Wiatr w Nogach,Seria Ciosów,Dezorientacja,Przytłaczające Tempo,Zryw,Błyskawiczna Odpowiedź,Trening Biegacza,Ostrze Pędu,Nienaganny Unik',
 endurance:'Lekcje Bólu,Twardy Trening,Fala Uderzeniowa,Siła z Hartu,Odbicie,Kamienne Ciało,Wysysanie Sił,Bastion,Regeneracja,Niewzruszona Góra,Żelazna Wola,Drugi Oddech,Hartowanie Ciała,Furia Rannego,Ostatni Szturm',
 intelligence:'Lekcje Mędrca,Bystry Trening,Obrócona Siła,Tarcza Umysłu,Mistrz Bonusów,Pierwszy Ruch,Przechwycenie,Geniusz,Dumna Postawa,Pojedynek Umysłów,Olśnienie,Czytanie Ruchów,Trening Umysłu,Ostatnia Myśl,Paraliż',
 ki:'Pamięć KI,Dyscyplina KI,Porażenie KI,Naładowany Cios,Obieg Energii,Przebijający Promień,Pancerz Aury,Mącenie Umysłu,Wyssanie KI,Głęboka Medytacja,Przytłaczająca Aura,Dezintegracja,Przebudzenie Mocy,Dominacja KI,Przeładowanie KI'
};
// Siła węzła na poziomie L = value + L × step (maksimum = baza + 10 × przyrost).
const node=(name,description,effect='',value=0,step=0,levels=1,cost=0,extra=0,kiCost=0,kiCostStep=0,cooldown=0)=>({name,description,effect,value,step,levels,cost,extra,kiCost,kiCostStep,cooldown});
// Opis właściciela (task 6jGxfjPfmQRxJchq z komentarzami): węzły 2–16 ścieżki Energii KI.
/** @type {[string,string,number,number,number?,number?,number?,number?,number?][]} */
const kiNodes=[
 ['Szansa na Zenkai Power po walce PvM.','zenkaiPvm',.1,.4],
 ['Więcej zdobywanego doświadczenia.','overLevel',0,50],
 ['Większa bazowa wartość treningu.','trainings',0,10],
 ['Umiejętność: szansa porazić przeciwnika obrażeniami równymi części Twojej KI.','kiZap',10,10,10,20,15,0,21],
 ['Twoje ataki są silniejsze o część Twojej KI.','kiAttack',10,1],
 ['Część KI rozkłada się po równo na siłę, szybkość, wytrzymałość i inteligencję.','kiShare',10,2],
 ['Część obrażeń Twoich technik pomija redukcję obrażeń technik.','kiIgnore',10,4],
 ['Twoja wytrzymałość rośnie o część Twojej KI.','kiEndurance',10,1],
 ['Inteligencja przeciwnika spada o część Twojej KI.','kiMind',10,1],
 ['Umiejętność: szansa wyssać połowę KI przeciwnika.','kiDrain',1,1,10,50,4000,500,8],
 ['Mocniejszy trening KI.','kiTraining',1,.5],
 ['Gdy masz więcej KI, przeciwnik traci tę różnicę. Kolejne poziomy: siła, szybkość, wytrzymałość, inteligencja, KI.','kiAura',0,1,5,50],
 ['Szansa zacząć dezintegrację: do końca walki przeciwnik traci co turę część maks. HP.','kiDisintegrate',1,.1,10,10],
 ['Szansa zacząć walkę z podwojoną KI.','kiAwaken',1,.4,10,100],
 ['Każdy 1% przewagi KI nad przeciwnikiem zwiększa bazowe obrażenia technik.','kiDominance',1500,4500,10,100],
 ['Umiejętność: szansa na przeładowanie, po którym techniki są silniejsze do końca walki.','kiOverload',1,.5,10,100,50,0,21]
];
// [T-011] Opis właściciela (task 6jGxqxrm6RqXhHcq z komentarzami): węzły 1–16 ścieżki Wytrzymałości.
/** @type {typeof kiNodes} */
const endNodes=[
 ['Szansa na Zenkai Power po walce PvM.','zenkaiPvm',.1,.4],
 ['Więcej zdobywanego doświadczenia.','overLevel',0,50],
 ['Większa bazowa wartość treningu.','trainings',0,10],
 ['Umiejętność: szansa na falę, która do końca walki zadaje co turę część Twojej wytrzymałości.','endWave',1,1,10,1,4000,0,21],
 ['Twoja siła rośnie o część Twojej wytrzymałości.','endStrength',1,2.9],
 ['Odbijasz część otrzymanych obrażeń.','endReflect',1,.9],
 ['Część siły, szybkości, inteligencji i KI przechodzi w wytrzymałość.','endStone',10,1],
 ['Leczysz się o część zadanych obrażeń.','endDrain',.1,.1],
 ['Za każdy 1% przewagi wytrzymałości nad przeciwnikiem rośnie Twoja obrona i życie.','endBastion',.01,.01,10,100],
 ['Umiejętność: leczysz część maksymalnego HP.','endRegen',20,1.1,10,0,10000,0,15],
 ['Gdy masz więcej wytrzymałości, część różnicy dodaje się do wszystkich Twoich statystyk.','endMountain',100,10],
 ['Szansa zacząć walkę z podwojoną wytrzymałością.','endWill',1,.4,10,100],
 ['Raz na walkę, gdy HP spadnie poniżej progu: leczysz się i tyle samo obrażeń zadajesz przeciwnikowi.','endSecond',10,2,10,5],
 ['Mocniejszy trening wytrzymałości.','endTraining',1,.5],
 ['Im mniej masz HP, tym silniejsze są Twoje ataki i techniki.','endFury',2,2,10,10],
 ['Umiejętność: cała obrona na kilka tur przechodzi w atak i atak technik.','endCharge',100,.1,10,5,6000,0,10]
];
// [T-012] Opis właściciela (task 6jH25PjjHVF6RjgH z odpowiedziami): węzły 1–16 ścieżki Siły.
/** @type {typeof kiNodes} */
const strNodes=[
 ['Szansa na Zenkai Power po walce PvM.','zenkaiPvm',.1,.4],
 ['Więcej zdobywanego doświadczenia.','overLevel',0,50],
 ['Większa bazowa wartość treningu.','trainings',0,10],
 ['Umiejętność: szansa zmiażdżyć przeciwnika i zniszczyć część jego obrony do końca walki.','strCrush',1,1,10,50,10000,0,21],
 ['Dodatkowe zdrowie za każdy punkt Twojej przewagi siły nad przeciwnikiem.','strVigor',1,.1],
 ['Na starcie wybierasz słaby punkt wroga; trafienie w niego zostawia ranę, która zwiększa kolejne obrażenia w ten punkt.','strWeak',10,1],
 ['Szansa, że do końca walki uderzasz dwa razy.','strTwin',1,.4,10,1],
 ['Szansa na furię, która podwaja wszystkie statystyki w walce.','strFrenzy',1,.1,10,100],
 ['Im mniej masz HP, tym większe zadajesz obrażenia.','strWrath',1,.4,10,1],
 ['Umiejętność: szansa przytłoczyć wroga, który przez kilka tur nie wyprowadzi ciosu.','strDaze',1,1.1,10,5,6000,0,15],
 ['Gdy masz więcej siły niż przeciwnik wytrzymałości i inteligencji razem, rosną obrażenia krytyczne.','strGiant',10,10],
 ['Szansa zacząć walkę z większą siłą.','strSurge',1,.4,10,50],
 ['Dobijasz przeciwnika, któremu zostało mało HP.','strFinish',5,1],
 ['Mocniejszy trening siły.','strTraining',1,.5],
 ['Co trzeci trafiony atak zadaje dodatkowe, nieuchronne obrażenia od zdrowia, które celowi zostało.','strThird',2,.2,10,3],
 ['Umiejętność: przez kilka tur Twoje zdrowie nie spada poniżej progu.','strRage',1,1,10,4,15000,0,10]
];
// [T-013] Opis właściciela (task 6jH2F9hv6Jxv8Jwq z odpowiedziami): węzły 1–16 ścieżki Szybkości.
/** @type {typeof kiNodes} */
const spdNodes=[
 ['Szansa na Zenkai Power po walce PvM.','zenkaiPvm',.1,.4],
 ['Więcej zdobywanego doświadczenia.','overLevel',0,50],
 ['Większa bazowa wartość treningu.','trainings',0,10],
 ['Umiejętność: błyskawiczny cios, którego siła rośnie z Twoją szybkością.','spdStrike',50,50,10,80,10000,0,21],
 ['Po każdym uniku kontrujesz ciosem zależnym od szybkości.','spdCounter',25,5],
 ['Gdy jesteś szybszy, różnica szybkości dodaje się do Twojej siły i KI.','spdMomentum',100,5],
 ['Przy bardzo dużej szansie na unik nieudany unik losuje się drugi raz.','spdLastDodge',0,4,10,90],
 ['Za przewagę szybkości rosną Twoje pozostałe statystyki.','spdWind',.1,.1,10,100],
 ['Co kilka ataków wyprowadzasz serię pełnych ciosów.','spdFlurry',2,1,10,5],
 ['Umiejętność: szansa zdezorientować wroga, który przez kilka tur nie wyprowadzi ciosu.','spdConfuse',1,1.1,10,4,6000,0,15],
 ['Wszystkie statystyki i bonusy wroga są słabsze.','spdTempo',10,1],
 ['Szansa zacząć walkę z większą szybkością.','spdBurst',1,.4,10,50],
 ['Po każdym udanym uniku od razu oddajesz cios za część swojego ataku.','spdReply',10,5],
 ['Mocniejszy trening szybkości.','spdTraining',1,.5],
 ['Do obrażeń i obrażeń technik dochodzi część Twojej szybkości.','spdBlade',1,.01],
 ['Umiejętność: szansa na nienaganny unik, który przez kilka tur omija każdy cios.','spdPerfect',10,1,10,4,15000,0,21]
];
// [T-014] Opis właściciela (task 6jH2MJFv7vCwCQxq z odpowiedziami): węzły 1–16 ścieżki Inteligencji.
/** @type {typeof kiNodes} */
const intNodes=[
 ['Szansa na Zenkai Power po walce PvM.','zenkaiPvm',.1,.4],
 ['Więcej zdobywanego doświadczenia.','overLevel',0,50],
 ['Większa bazowa wartość treningu.','trainings',0,10],
 ['Umiejętność: za przewagę inteligencji kolejne ataki wroga ranią także jego.','intMirror',10,1,10,10,10000,0,21],
 ['Zdrowie i obrona za każdy punkt Twojej przewagi inteligencji nad przeciwnikiem.','intShield',.5,.1],
 ['Twoje bonusy w walce są silniejsze.','intBonus',1,.1],
 ['Zawsze zaczynasz walkę, a przewaga inteligencji zwiększa Twoje obrażenia.','intFirst',.01,.01,10,100],
 ['Szansa przechwycić technikę lub umiejętność wroga i użyć jej w następnym ataku.','intSteal',1,.1],
 ['Za każdy punkt przewagi inteligencji rosną Twoje pozostałe statystyki.','intGenius',.01,.01],
 ['Umiejętność: powalasz przeciwnika siłą woli; obrażenia z Twojej inteligencji, a on traci turę.','intStance',10,5,10,1,6000,0,8],
 ['W walce sam na sam wszystkie bonusy wroga są słabsze.','intDuel',1,1],
 ['Szansa zacząć walkę z większą inteligencją.','intInsight',1,.4,10,50],
 ['Ataki, techniki i umiejętności przeciw Tobie częściej chybiają.','intRead',.1,.1],
 ['Mocniejszy trening inteligencji.','intTraining',1,.5],
 ['Pierwszy śmiertelny cios odbijasz w przeciwnika i przeżywasz.','intLast',10,2],
 ['Umiejętność: atak, obrona, HP i KI wroga spadają do końca walki.','intParalyze',50,2,10,0,15000,0,21]
];
const pathNode=rows=>(name,i)=>{const [description,effect,value,step,levels=10,extra=0,kiCost=0,kiCostStep=0,cooldown=0]=rows[i];return node(name,description,effect,value,step,levels,1,extra,kiCost,kiCostStep,cooldown);};
const defaultNode=path=>(_,i)=>{
 const name=i?nodeNames[path].split(',')[i-1]:'Iskra Zenkai';
 if(path==='ki')return pathNode(kiNodes)(name,i);
 if(path==='endurance')return pathNode(endNodes)(name,i);
 if(path==='strength')return pathNode(strNodes)(name,i);
 if(path==='speed')return pathNode(spdNodes)(name,i);
 return pathNode(intNodes)(name,i);
};
// Reguły ścieżki KI wspólne dla węzłów: kolejność statystyk węzła 12 i umiejętności na mapie, World Bossy, podstawa wyssania na mapie.
export const kiAuraStats=Object.freeze(['strength','speed','endurance','intelligence','ki']);
export const kiSkillNames=Object.freeze(['overload','drain','zap']);
export const endSkillNames=Object.freeze(['regen','wave','charge']);
export const strSkillNames=Object.freeze(['rage','crush','daze']);
export const spdSkillNames=Object.freeze(['perfect','confuse','strike']);
export const intSkillNames=Object.freeze(['paralyze','mirror','stance']);
// [T-012] Liczby węzła 6 (rzut 0…rolls−1, trafienie poniżej `hits`; od poziomu `topLevel` więcej trafień i punktów), szanse pokazywane graczowi i próg samoczynnego Szału.
const strNumbers=Object.freeze({weakRolls:[1,1000],weakHits:[0,1000],weakPoints:[1,10],weakTopLevel:[1,100],weakTopHits:[0,1000],weakTopPoints:[1,10],weakShownPct:[0,100],weakShownTopPct:[0,100],rageAutoHpPct:[0,100]});
export const kiShareStats=Object.freeze(['strength','speed','endurance','intelligence']);
export const kiDrainBases=Object.freeze(['maxKi','kiStat']);
const defaultKiRules=Object.freeze({...Object.fromEntries(kiAuraStats.map((s,i)=>['aura'+(i+1),s])),...Object.fromEntries(kiSkillNames.map((s,i)=>['skill'+(i+1),s])),...Object.fromEntries(endSkillNames.map((s,i)=>['endSkill'+(i+1),s])),...Object.fromEntries(strSkillNames.map((s,i)=>['strSkill'+(i+1),s])),...Object.fromEntries(spdSkillNames.map((s,i)=>['spdSkill'+(i+1),s])),...Object.fromEntries(intSkillNames.map((s,i)=>['intSkill'+(i+1),s])),mirrorMaxAttacks:10,weakRolls:11,weakHits:2,weakPoints:1,weakTopLevel:10,weakTopHits:3,weakTopPoints:2,weakShownPct:20,weakShownTopPct:30,rageAutoHpPct:50,worldBossImmune:true,drainBase:'maxKi',shareStrength:25,shareSpeed:25,shareEndurance:25,shareIntelligence:25});
const nodeDefaults=Object.freeze({step:0,levels:1,extra:0,kiCost:0,kiCostStep:0,cooldown:0});
// Rewizje sprzed poziomów węzłów (trzymają je trwające walki) nie mają nowych pól: brakujące dostają wartości domyślne.
const record=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
export const fillTree=tree=>record(tree)&&record(tree.paths)?{levelsPerRebirth:2,...tree,kiRules:{...defaultKiRules,...tree.kiRules},
 paths:Object.fromEntries(Object.entries(tree.paths).map(([id,nodes])=>[id,Array.isArray(nodes)?nodes.map(n=>record(n)?{...nodeDefaults,...n}:n):nodes]))}:tree;
export const treeNodeOpen=n=>!!n?.effect&&n.value+n.step>0&&n.cost>0;
// Kupione poziomy węzłów. Zakup sprzed poziomów (pusta lista) to po jednym na węzeł.
export const treeLevels=(nodes,levels)=>Array.from({length:treeNodeCount},(_,i)=>levels?.[i]||(i<(nodes??0)?1:0));
// Najwyżej `levelsPerRebirth` poziomów węzła na każde odrodzenie.
export const treeLevelCap=(n,count,perRebirth)=>Math.min(n.levels,perRebirth*count);
// Węzeł 15 (właściciel): `value` to siła 1. poziomu, przyrost od 2.
export const treeValue=(n,level)=>Math.round((n.value+n.step*(n.effect==='kiDominance'?level-1:level))*1000)/1000;
const bought=(tree,path,nodes,levels)=>{const at=treeLevels(nodes,levels);return (fillTree(tree)?.paths?.[path]??[]).flatMap((n,i)=>n.effect&&at[i]?[{node:n,level:at[i]}]:[]);};
// Bonusy z odrodzeń plus efekty kupionych węzłów wybranej ścieżki.
export function withTree(bonuses,tree,path,nodes,levels){
 const out={...bonuses};
 for(const {node:n,level} of bought(tree,path,nodes,levels))out[n.effect]=Number(out[n.effect]??0)+treeValue(n,level);
 return out;
}
// Parametry walki ścieżki Energii KI; null, gdy żaden kupiony węzeł nie działa w walce.
export function kiTreeOf(tree,path,nodes,levels){
 const out=Object.fromEntries(bought(tree,path,nodes,levels).filter(x=>/^(?:ki|end|str|spd|int)/.test(x.node.effect)&&!x.node.effect.endsWith('Training'))
  .map(({node:n,level})=>[n.effect,{value:treeValue(n,level),extra:n.extra,cost:n.kiCost+n.kiCostStep*level,cooldown:n.cooldown}]));
 if(!Object.keys(out).length)return null;
 const rules=fillTree(tree).kiRules,shareKey=s=>'share'+s[0].toUpperCase()+s.slice(1);
 const weak=bought(tree,path,nodes,levels).find(x=>x.node.effect==='strWeak'),top=weak&&weak.level>=rules.weakTopLevel;
 return {...out,auraOrder:kiAuraStats.map((_,i)=>rules['aura'+(i+1)]),skillOrder:[...kiSkillNames.map((_,i)=>rules['skill'+(i+1)]),...endSkillNames.map((_,i)=>rules['endSkill'+(i+1)]),...strSkillNames.map((_,i)=>rules['strSkill'+(i+1)]),...spdSkillNames.map((_,i)=>rules['spdSkill'+(i+1)]),...intSkillNames.map((_,i)=>rules['intSkill'+(i+1)])],...out.intMirror&&{mirrorMax:rules.mirrorMaxAttacks},...out.strRage&&{rageAutoPct:rules.rageAutoHpPct},...weak&&{weak:{rolls:rules.weakRolls,hits:top?rules.weakTopHits:rules.weakHits,points:top?rules.weakTopPoints:rules.weakPoints}},worldBossImmune:rules.worldBossImmune,drainBase:rules.drainBase,shares:Object.fromEntries(kiShareStats.map(s=>[s,rules[shareKey(s)]]))};
}

export const defaultRebirthRules=Object.freeze({
 enabled:false,firstWall:200,wallStep:200,maxRebirths:10,
 // Kara EXP zależna od poziomu ponad ścianę (%); między progami wykładniczo, powyżej ostatniego stała.
 expPenalty:[{over:1,pct:14},{over:10,pct:80},{over:20,pct:96},{over:30,pct:99.2}],
 pressureEveryLevels:20,pressurePct:10,pressureMaxPct:90,
 removalMaxPct:99,removalMinPct:75,expBonusPct:50,pointsPerCategory:10,categoryBaseBonusPct:0.1,
 secondGoalMultiplier:4,nextGoalMultiplier:3,techniqueLevel4:600,techniqueLevel5:800,
 categories:Object.fromEntries(rebirthCategories.map(c=>[c.id,{goal:c.goal,weight:1,maxBonusPct:5}])),
 tree:{resetZeni:0,levelsPerRebirth:2,kiRules:defaultKiRules,paths:Object.fromEntries(treePaths.map(([id])=>[id,Array.from({length:treeNodeCount},defaultNode(id))]))}
});

const limits={firstWall:[1,1000000,true],wallStep:[1,1000000,true],maxRebirths:[0,1000,true],pressureEveryLevels:[1,1000000,true],pressurePct:[0,100],pressureMaxPct:[0,99],removalMaxPct:[0,100],removalMinPct:[0,100],expBonusPct:[0,10000],pointsPerCategory:[0,1000,true],categoryBaseBonusPct:[0,100],secondGoalMultiplier:[1,1000],nextGoalMultiplier:[1,1000],techniqueLevel4:[1,2147483647,true],techniqueLevel5:[1,2147483647,true]};
export function validateRebirthRules(input){
 const data=record(input)?{...input,tree:fillTree(input.tree)}:input;
 const fail=()=>{throw Error('invalid_content_definition');};
 const keyed=(v,keys)=>record(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
 const number=(n,min,max,whole)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max&&(!whole||Number.isSafeInteger(n));
 if(!keyed(data,Object.keys(defaultRebirthRules))||typeof data.enabled!=='boolean')fail();
 for(const [key,[min,max,whole]] of Object.entries(limits))if(!number(data[key],min,max,whole))fail();
 if(data.removalMinPct>data.removalMaxPct)fail();
 const points=data.expPenalty;
 if(!Array.isArray(points)||!points.length||points.length>20||!points.every((p,i)=>keyed(p,['over','pct'])&&number(p.over,i?points[i-1].over+1:1,1000000,true)&&number(p.pct,0,99.99)))fail();
 if(!keyed(data.categories,rebirthCategories.map(c=>c.id)))fail();
 for(const c of Object.values(data.categories))if(!keyed(c,['goal','weight','maxBonusPct'])||!number(c.goal,1,1e15)||!number(c.weight,0,1000)||!number(c.maxBonusPct,data.categoryBaseBonusPct,1000))fail();
 const tree=data.tree,text=(v,max)=>typeof v==='string'&&v.length<=max;
 if(!keyed(tree,['resetZeni','levelsPerRebirth','kiRules','paths'])||!number(tree.resetZeni,0,1000000000,true)||!number(tree.levelsPerRebirth,1,100,true)||!keyed(tree.paths,treePaths.map(([id])=>id)))fail();
 for(const nodes of Object.values(tree.paths))if(!Array.isArray(nodes)||nodes.length!==treeNodeCount||!nodes.every((n,i)=>keyed(n,['name','description','effect','value','step','levels','cost','extra','kiCost','kiCostStep','cooldown'])&&text(n.name,60)&&text(n.description,300)&&(i?n.effect===''||treeEffects.some(([id])=>id===n.effect):n.effect==='zenkaiPvm')&&number(n.value,0,1000000)&&number(n.step,0,1000000)&&number(n.levels,1,100,true)&&number(n.cost,0,1000000,true)&&number(n.extra,0,1000000)&&number(n.kiCost,0,1000000000,true)&&number(n.kiCostStep,0,1000000000,true)&&number(n.cooldown,0,10000,true)))fail();
 const rules=tree.kiRules,permutation=(prefix,values)=>new Set(values.map((_,i)=>rules[prefix+(i+1)])).size===values.length&&values.every((_,i)=>values.includes(rules[prefix+(i+1)]));
 if(!keyed(rules,Object.keys(defaultKiRules))||!permutation('aura',kiAuraStats)||!permutation('skill',kiSkillNames)||!permutation('endSkill',endSkillNames)||!permutation('strSkill',strSkillNames)||!permutation('spdSkill',spdSkillNames)||!permutation('intSkill',intSkillNames)||!number(rules.mirrorMaxAttacks,1,1000,true)||!Object.entries(strNumbers).every(([k,[min,max]])=>number(rules[k],min,max,!k.endsWith('Pct')))||typeof rules.worldBossImmune!=='boolean'||!kiDrainBases.includes(rules.drainBase))fail();
 const shares=kiShareStats.map(s=>rules['share'+s[0].toUpperCase()+s.slice(1)]);
 if(shares.some(v=>typeof v!=='number'||!(v>=0))||shares.reduce((a,b)=>a+b,0)!==100)fail();
 return structuredClone(data);
}
// Zasady z definicji treści; null = system wyłączony.
export const activeRebirthRules=data=>data?.enabled===true?validateRebirthRules(data):null;

export const wallLevel=(rules,count)=>rules.firstWall+rules.wallStep*count;
export const levelsOverWall=(rules,count,level)=>Math.max(0,level-wallLevel(rules,count));
// Jaka część EXP zostaje po karze ściany (1 = bez kary).
export function wallRemainder(rules,over){
 if(over<=0)return 1;
 let from={over:0,left:1};
 for(const p of rules.expPenalty){
  const to={over:p.over,left:1-p.pct/100};
  if(over<=to.over)return from.left*(to.left/from.left)**((over-from.over)/(to.over-from.over));
  from=to;
 }
 return from.left;
}
export const pressurePct=(rules,count,level)=>Math.min(rules.pressureMaxPct,rules.pressurePct*Math.ceil(levelsOverWall(rules,count,level)/rules.pressureEveryLevels));
// Mnożnik zdobywanego EXP (w milionowych) na danym poziomie: premie za odrodzenia × kara ściany.
export function expFactorPpm(rules,count,allExpPct,level){
 const factor=(1+(rules.expBonusPct*count+allExpPct)/100)*wallRemainder(rules,levelsOverWall(rules,count,level));
 return Math.max(1,Math.round(factor*1e6));
}
export function categoryGoal(rules,id,count){
 const goal=Math.round(rules.categories[id].goal*(count?rules.secondGoalMultiplier*rules.nextGoalMultiplier**(count-1):1));
 return Math.min(goal,rebirthCategory(id)?.max??goal);
}
// values: dorobek w kategoriach (liczniki już po odjęciu stanu z poprzedniego odrodzenia).
export function rebirthProgress(rules,count,values){
 let weight=0,sum=0;
 const categories=rebirthCategories.map(c=>{
  const goal=categoryGoal(rules,c.id,count),value=Math.max(0,Number(values[c.id])||0),progress=Math.min(1,value/goal),set=rules.categories[c.id];
  weight+=set.weight;sum+=set.weight*progress;
  return {id:c.id,label:c.label,bonus:c.bonus,value,goal,progress,
   points:Math.floor(progress*rules.pointsPerCategory),maxPoints:rules.pointsPerCategory,
   bonusPct:Math.round((rules.categoryBaseBonusPct+(set.maxBonusPct-rules.categoryBaseBonusPct)*progress)*1000)/1000,maxBonusPct:set.maxBonusPct};
 });
 const readiness=weight?sum/weight:0;
 return {categories,readiness,removalPct:rules.removalMaxPct-(rules.removalMaxPct-rules.removalMinPct)*readiness};
}
// Statystyka po odrodzeniu: startowa zostaje, z reszty zostaje (100 − removalPct)%.
export function statAfterRebirth(value,starter,removalPct){
 return value<=starter?value:starter+Math.floor((value-starter)*(100-removalPct)/100);
}
