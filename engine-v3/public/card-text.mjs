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
 [/^(wejście|zgon|przy ataku): (.+)$/,(all,when,effect)=>triggers[when]+', '+effect],
 [/^przy ataku (.+)$/,'Kiedy ten wojownik atakuje, ma $1'],
 [/^(dobierz kartę, gdy masz .+)$/,triggers.wejście+', $1'],
 [/^(\+\d+.*|SA, gdy .+)$/,'Ten wojownik ma $1'],
 [/^niszczony (.+)$/,'Ten wojownik jest niszczony $1'],
 [/^po (ataku|wygranej walce) (.+)$/,'Po $1 ten wojownik $2'],
 [/^gdy zakręcony, (.+)$/,'Gdy ten wojownik jest zakręcony, $1'],
 [/^nie blokują go (.+)$/,'Tego wojownika nie mogą blokować $1'],
 [/^((?:odkręca się|wraca na rękę|atakuje w|może atakować|wygrywa walkę) .+)$/,'Ten wojownik $1'],
];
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
 const text=expand(found?row.replace(...found):row);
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
