// [57g][57k] Opis karty jak w Duel Masters: jedna zdolność w wierszu, pełne nazwy słów kluczowych,
// całe zdania i kolejność z oryginalnych kart (Shield Trigger, ewolucja, Blocker na początku).
// Tylko wyświetlanie; silnik czyta oryginalny tekst (src/cards/abilities.mjs), a zdania mają mówić to, co on robi.
const names={B:'Blocker',ST:'Shield Trigger',SA:'Speed Attacker',DB:'Double Breaker',TB:'Triple Breaker',SL:'Slayer'};
const hints={
 B:'Kiedy atakuje wojownik przeciwnika, możesz zakręcić swojego wojownika z Blockerem, aby zatrzymać atak. Potem obaj walczą.',
 ST:'Kiedy ta karta trafia z Twoich tarcz na rękę, możesz od razu zagrać ją za darmo.',
 SA:'Ten wojownik może atakować już w turze, w której wszedł na pole.',
 DB:'Ten wojownik rozbija 2 tarcze.',
 TB:'Ten wojownik rozbija 3 tarcze.',
 SL:'Kiedy ten wojownik przegrywa walkę, zniszcz wojownika, który go pokonał.',
 Charger:'Po rzuceniu tego zaklęcia włóż je do swojej many zamiast na cmentarz.',
};
// Zdolności, które mogą stać w wyliczeniu po przecinku przed resztą opisu.
const listed=/^(B|SA|DB|TB|SL|ST|NG|NB|PA\+\d+|NG przy wejściu|nie blokuje|nie można go wybrać(?: ani zakręcić| zaklęciem ani efektem)?)(?:, |$)/;
// Przecinek przed warunkiem należy do zdolności: „SA, gdy masz …”.
const condition=/^(?:gdy (?!przeciwnik |zakręcony)|jeśli )/;
const triggers={wejście:'Kiedy wkładasz tego wojownika na pole',zgon:'Kiedy ten wojownik zostaje zniszczony','przy ataku':'Kiedy ten wojownik atakuje'};
const untargetable='Przeciwnik nie może wybrać tego wojownika zaklęciem ani efektem';
// Skróty z opisów rozpisane na zdania; pierwszy pasujący wzorzec.
const sentences=[
 [/^NG$/,'Ten wojownik nie może atakować graczy'],
 [/^NB$/,'Ten wojownik nie może być zablokowany'],
 [/^nie blokuje$/,'Ten wojownik nie może blokować'],
 [/^nie można go wybrać(?: zaklęciem ani efektem)?$/,untargetable],
 [/^nie można go wybrać ani zakręcić$/,'Przeciwnik nie może wybrać ani zakręcić tego wojownika'],
 [/^NG przy wejściu$/,'W turze, w której wchodzi na pole, ten wojownik może atakować wojowników, ale nie graczy'],
 [/^(wejście|zgon|przy ataku): (.+)$/,(all,when,body)=>triggers[when]+', '+effect(body)],
 [/^przy ataku (.+)$/,'Kiedy ten wojownik atakuje, ma $1'],
 [/^dobierz kartę, gdy masz (.+)$/,triggers.wejście+', dobierz 1 kartę, jeśli masz $1'],
 [/^(\+\d+.*|SA, gdy .+)$/,'Ten wojownik ma $1'],
 [/^niszczony (.+)$/,'Ten wojownik jest niszczony $1'],
 [/^po (ataku|wygranej walce) (.+)$/,'Po $1 ten wojownik $2'],
 [/^gdy zakręcony, (.+)$/,'Gdy ten wojownik jest zakręcony, $1'],
 [/^nie blokują go (.+)$/,'Tego wojownika nie mogą blokować $1'],
 [/^((?:odkręca się|wraca na rękę|atakuje w|może atakować|wygrywa walkę) .+)$/,'Ten wojownik $1'],
];
// Zdania efektów na wzór Duel Masters; kto wybiera i czy „możesz”, jest jak w src/cards/game.mjs.
const cards=n=>n+(Number(n)===1?' kartę':n%10>1&&n%10<5&&(n%100<10||n%100>20)?' karty':' kart');
const enemy=n=>Number(n)===1?'jednego z wojowników przeciwnika':n+' wojowników przeciwnika';
const weak=n=>'który ma '+n+' siły lub mniej';
const search=what=>'przeszukaj swoją talię. Możesz wziąć z niej na rękę '+what+'. Potem potasuj talię';
const back=(who,them='go',to='na rękę właściciela')=>'wybierz '+who+' i zwróć '+them+' '+to;
const effects=[
 [/^dobierz (?:kartę|(\d+))$/,(all,n=1)=>'dobierz '+cards(n)],
 [/^dobierz (\d+), odrzuć (\d+)$/,(all,n,m)=>'dobierz '+cards(n)+'. Potem odrzuć '+cards(m)+' ze swojej ręki'],
 [/^poszukaj w talii zaklęcia i weź na rękę$/,()=>search('zaklęcie')],
 [/^poszukaj w talii dowolnego wojownika i weź na rękę$/,()=>search('dowolnego wojownika')],
 [/^poszukaj w talii karty o koszcie do (\d+) i weź na rękę$/,(all,n)=>search('kartę o koszcie '+n+' lub mniejszym')],
 [/^poszukaj (?:w talii )?(.+?)(?: w talii)?$/,(all,what)=>search(what)],
 [/^zakręć wszystkich wojowników o sile do (\d+)$/,'zakręć wszystkich wojowników przeciwnika, którzy mają $1 siły lub mniej'],
 [/^zakręć do (\d+) wojowników przeciwnika$/,'zakręć maksymalnie $1 wojowników przeciwnika'],
 [/^zakręć (\d+) wojownik(?:a|ów)(?: przeciwnika)?$/,(all,n)=>'zakręć '+enemy(n)],
 [/^zakręć wojownika o koszcie do (\d+)$/,'zakręć jednego z wojowników przeciwnika o koszcie $1 lub mniejszym'],
 [/^zakręć wojownika$/,'zakręć '+enemy(1)],
 [/^zniszcz wszystkich nieczarnych wojowników$/,'zniszcz wszystkich wojowników obu graczy, którzy nie są czarni'],
 [/^zniszcz wszystkich wojowników do (\d+)$/,'zniszcz wszystkich innych wojowników obu graczy, którzy mają $1 siły lub mniej'],
 [/^zniszcz wszystkich wojowników o sile do (\d+)$/,'zniszcz wszystkich wojowników przeciwnika, którzy mają $1 siły lub mniej'],
 [/^zniszcz wszystkich wojowników z siłą do (\d+), obu graczy$/,'zniszcz wszystkich wojowników obu graczy, którzy mają $1 siły lub mniej'],
 [/^zniszcz do (\d+) wojowników o sile do (\d+)$/,'zniszcz maksymalnie $1 wojowników przeciwnika, którzy mają $2 siły lub mniej'],
 [/^zniszcz wojownika z B o sile do (\d+)$/,(all,n)=>'zniszcz '+enemy(1)+' z umiejętnością Blocker, '+weak(n)],
 [/^zniszcz wojownika z B$/,'zniszcz '+enemy(1)+' z umiejętnością Blocker'],
 [/^zniszcz wojownika o sile do (\d+)$/,(all,n)=>'zniszcz '+enemy(1)+', '+weak(n)],
 [/^zniszcz 1 zakręconego wojownika$/,'zniszcz jednego z zakręconych wojowników przeciwnika'],
 [/^zniszcz (?:1 )?wojownika$/,'zniszcz '+enemy(1)],
 [/^zniszcz wojownika, który zaatakował w tej turze$/,'zniszcz wojownika przeciwnika, który atakował w tej turze'],
 [/^zniszcz swojego wojownika i wojownika przeciwnika$/,'zniszcz jednego ze swoich wojowników i '+enemy(1)],
 [/^zniszcz swojego wojownika i dobierz (\d+)$/,(all,n)=>'zniszcz jednego ze swoich wojowników. Jeśli to zrobisz, dobierz '+cards(n)],
 [/^zniszcz swojego wojownika: następny kosztuje (\d+) mniej$/,'zniszcz jednego ze swoich wojowników. Jeśli to zrobisz, następny kosztuje $1 mniej'],
 [/^zniszcz też atakującego o koszcie do (\d+)$/,'zniszcz też atakującego, jeśli jego koszt to $1 lub mniej'],
 [/^cofnij wojownika do ręki właściciela$/,back('wojownika na polu')],
 [/^cofnij (?:do rąk|na rękę) (do )?(\d+) wojowników$/,(all,upTo,n)=>back((upTo?'maksymalnie ':'')+n+' wojowników na polu','ich','na ręce właścicieli')],
 [/^cofnij na rękę wojownika o sile do (\d+)$/,(all,n)=>back('wojownika na polu, '+weak(n)+',')],
 [/^wojownik o koszcie do (\d+) wraca na rękę właściciela$/,(all,n)=>back('wojownika na polu o koszcie '+n+' lub mniejszym')],
 [/^cofnij na rękę zakręconego wojownika i dobierz kartę$/,back('zakręconego wojownika na polu')+'. Potem dobierz 1 kartę'],
 [/^cofnij swojego wojownika na rękę i dobierz kartę$/,'zwróć jednego ze swoich wojowników na rękę. Potem dobierz 1 kartę'],
 [/^cofnij na rękę wszystkich wojowników o sile do (\d+)$/,'zwróć na ręce właścicieli wszystkich wojowników, którzy mają $1 siły lub mniej'],
 [/^cofnij wszystkich innych wojowników do rąk$/,'zwróć wszystkich innych wojowników na ręce właścicieli'],
 [/^cofnij ewolucję(?::.*)?$/,'wybierz ewolucję na polu i zwróć jej górną kartę na rękę właściciela'],
 [/^wojownik przeciwnika(?: o sile do (\d+))? idzie do jego many$/,(all,n)=>'wybierz wojownika przeciwnika'+(n?', '+weak(n)+',':'')+' i włóż go do jego many'],
 [/^do (\d+) wojowników przeciwnika idzie do jego many$/,'wybierz maksymalnie $1 wojowników przeciwnika i włóż ich do jego many'],
 [/^przeciwnik odrzuca (?:(\d+) )?kart[ęy]?$/,(all,n=1)=>'przeciwnik odrzuca '+cards(n)+' ze swojej ręki'],
 [/^przeciwnik odrzuca 1 losową kartę$/,'przeciwnik odrzuca 1 losową kartę ze swojej ręki'],
 [/^przeciwnik odrzuca (\d+) losowe karty$/,'przeciwnik odrzuca $1 losowe karty ze swojej ręki'],
 [/^gdy przeciwnik ma (\d+)\+ kart, odrzuca losową$/,'jeśli przeciwnik ma na ręce $1 lub więcej kart, odrzuca losową'],
 [/^przeciwnik odrzuca całą rękę$/,'przeciwnik odrzuca wszystkie karty ze swojej ręki'],
 [/^obejrzyj rękę przeciwnika i wybierz (\d+) kartę do odrzucenia$/,'obejrzyj rękę przeciwnika i wybierz $1 kartę. Przeciwnik ją odrzuca'],
 [/^przeciwnik niszczy (\d+) kartę ze swojej many i (\d+) wojownika$/,'przeciwnik niszczy $1 kartę ze swojej many i $2 swojego wojownika'],
 [/^zniszcz 1 kartę z many przeciwnika$/,'wybierz kartę w manie przeciwnika i włóż ją na jego cmentarz'],
 [/^obaj gracze zostawiają w manie po (\d+) kart, resztę na cmentarz$/,'każdy gracz zostawia w manie $1 kart, a resztę wkłada na swój cmentarz'],
 [/^przenieś 1 tarczę przeciwnika na jego cmentarz$/,'wybierz tarczę przeciwnika i włóż ją na jego cmentarz'],
 [/^przeciwnik pokazuje rękę$/,'przeciwnik pokazuje Ci swoją rękę'],
 [/^skopiuj jedno jego zaklęcie i użyj$/,'możesz skopiować jedno jego zaklęcie i użyć go'],
 [/^usuń z gry 1 wojownika/,'usuń z gry '+enemy(1)],
 [/^(\d+) kart[ay] z talii do many$/,(all,n)=>'włóż '+cards(n)+' z wierzchu talii do swojej many'],
 [/^1 karta z talii do many, a 1 z many na rękę$/,'włóż 1 kartę z wierzchu talii do swojej many. Potem zwróć 1 kartę ze swojej many na rękę'],
 [/^karta z (many|cmentarza|many albo cmentarza) na rękę$/,(all,zone)=>'zwróć kartę '+({many:'ze swojej many',cmentarza:'ze swojego cmentarza'}[zone]??'ze swojej many albo cmentarza')+' na rękę'],
 [/^karta z cmentarza do many$/,'włóż kartę ze swojego cmentarza do swojej many'],
 [/^(\d+) wojowników z cmentarza na rękę$/,'zwróć $1 wojowników ze swojego cmentarza na rękę'],
 [/^(\d+) karty z cmentarza na rękę$/,'zwróć $1 karty ze swojego cmentarza na rękę'],
 [/^odzyskaj zaklęcie z cmentarza$/,'zwróć zaklęcie ze swojego cmentarza na rękę'],
 [/^wojownik z cmentarza wraca na rękę i odkręć swoich wojowników$/,'zwróć wojownika ze swojego cmentarza na rękę. Potem odkręć wszystkich swoich wojowników'],
 [/^wojownik z cmentarza na rękę i zniszcz wojownika z B o sile do (\d+)$/,(all,n)=>'zwróć wojownika ze swojego cmentarza na rękę. Potem zniszcz '+enemy(1)+' z umiejętnością Blocker, '+weak(n)],
 [/^wojownik o koszcie do (\d+) z (cmentarza wraca|many) na stół$/,(all,n,zone)=>'wystaw na pole '+(zone==='many'?'ze swojej many':'ze swojego cmentarza')+' wojownika (nie ewolucję) o koszcie '+n+' lub mniejszym'],
 [/^wystaw z talii wojownika o koszcie do (\d+)$/,'przeszukaj swoją talię. Możesz wystawić z niej na pole wojownika (nie ewolucję) o koszcie $1 lub mniejszym. Potem potasuj talię'],
 [/^obejrzyj (\d+) kart[y]? z talii, weź (\d+)$/,(all,n,m)=>'obejrzyj '+cards(n)+' z wierzchu talii. Weź '+cards(m)+' na rękę, a resztę włóż na spód talii'],
 [/^weź na rękę do (\d+) ewolucji z wierzchnich (\d+) kart talii$/,'obejrzyj $2 kart z wierzchu talii. Możesz wziąć na rękę maksymalnie $1 ewolucje, a resztę włóż na spód talii'],
 [/^rozbij (\d+) swoją tarczę$/,'rozbij $1 ze swoich tarcz'],
 [/^(?:podejrzyj|obejrzyj) 1 tarczę(?: przeciwnika albo swoją)?$/,'podejrzyj 1 tarczę (swoją albo przeciwnika)'],
 [/^połóż (?:kartę|(\d+) karty) z wierzchu talii na swoje tarcze$/,(all,n=1)=>'dodaj '+cards(n)+' z wierzchu talii do swoich tarcz'],
 [/^połóż kartę z wierzchu talii na swoje tarcze i zakręć (\d+) wojownika$/,(all,n)=>'dodaj 1 kartę z wierzchu talii do swoich tarcz. Potem zakręć '+enemy(n)],
 [/^mają B do Twojej następnej tury$/,'do Twojej następnej tury Twoi wojownicy mają Blocker'],
 [/^za każdego Twojego wojownika z siłą (\d+)\+ dobierz kartę$/,'za każdego swojego wojownika, który ma $1 siły lub więcej, dobierz 1 kartę'],
 [/^2 wojowników do końca tury zamienia się siłą$/,'wybierz 2 wojowników na polu. Do końca tury zamieniają się siłą'],
 [/^zamień się siłą z wojownikiem$/,'zamień siłę tego wojownika z siłą wybranego wojownika'],
 [/^przejmij wojownika o sile do (\d+), póki (.+) żyje$/,'przejmij wojownika przeciwnika, który ma $1 siły lub mniej, dopóki $2 jest na polu'],
 [/^wojownik przeciwnika musi atakować w jego turze$/,'wybierz wojownika przeciwnika. W jego turze musi on atakować'],
 [/^dwa z efektów (.+)$/,'wybierz dwa z efektów $1'],
 [/^Twój wojownik (ma|nie może) (.+)$/,'jeden z Twoich wojowników $1 $2'],
];
function effect(body){
 const choice=/^wybierz jedno: (.+)$/.exec(body)?.[1];
 if(choice)return 'wybierz jedno: '+choice.split(/, | albo /).map(effect).join(' albo ');
 const found=effects.find(([pattern])=>pattern.test(body));
 return found?body.replace(...found):body;
}
const short=/(?<![\p{L}])(?:B|SA|DB|TB|SL)(?![\p{L}])/gu;
const expand=text=>text.replace(/PA\+(\d+)/g,'Power Attacker +$1').replace(/z B(?![\p{L}])/gu,'z Blockerem').replace(short,word=>names[word]);

// rank: kolejność wierszy na karcie; równe zostają w kolejności z opisu.
function describe(row){
 if(row==='ST'||row==='B')return {rank:row==='ST'?0:2,icon:row,text:names[row],hint:hints[row]};
 if(Object.hasOwn(names,row))return {rank:row==='DB'||row==='TB'?4:3,text:names[row],hint:hints[row]};
 if(row==='Charger')return {rank:4,text:row,hint:hints.Charger};
 const power=/^PA\+(\d+)$/.exec(row)?.[1];
 if(power)return {rank:3,text:'Power Attacker +'+power,hint:'Kiedy atakuje, ten wojownik ma +'+power+' siły.'};
 const evolves=/^EW: (.+)$/.exec(row)?.[1];
 if(evolves)return {rank:1,evolves,text:'Ewolucja — połóż na jednego ze swoich wojowników: '+evolves,hint:'Ewolucja może atakować od razu.'};
 const attack=/ma PA\+(\d+)/.exec(row)?.[1];
 const hint=[...attack?['Power Attacker: kiedy atakuje, ma +'+attack+' siły.']:[],...new Set(row.match(short)??[])].map(word=>Object.hasOwn(names,word)?names[word]+': '+hints[word]:word).join(' ');
 const found=sentences.find(([pattern])=>pattern.test(row));
 const text=expand(found?row.replace(...found):effect(row));
 // „bazowa” to etykieta, nie zdanie.
 return {rank:3,text:text.charAt(0).toUpperCase()+text.slice(1)+(row==='bazowa'?'':'.'),hint};
}

export function abilityRows(text){
 const rows=[];
 for(let part of String(text??'').split(';').map(value=>value.trim()).filter(Boolean)){
  if(part.startsWith('ST. ')){rows.push('ST');part=part.slice(4);}
  for(let match;(match=listed.exec(part))&&!condition.test(part.slice(match[0].length));){rows.push(match[1]);part=part.slice(match[0].length);}
  if(part)rows.push(part);
 }
 return rows.map(describe).sort((a,b)=>a.rank-b.rank);
}
