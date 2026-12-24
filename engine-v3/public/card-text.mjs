// [57g] Opis karty jak w Duel Masters: jedna zdolność w wierszu, przy skrótach objaśnienie.
// Tylko wyświetlanie; silnik czyta oryginalny tekst (src/cards/abilities.mjs), a objaśnienia mają mówić to, co on robi.
const hints={
 B:'bloker: może się zakręcić i przejąć na siebie atak przeciwnika',
 SA:'może atakować już w turze, w której wszedł na stół',
 DB:'atakując gracza, rozbija 2 tarcze',
 TB:'atakując gracza, rozbija 3 tarcze',
 SL:'gdy przegra walkę, wojownik, który go pokonał, też ginie',
 ST:'gdy karta wypada z Twojej tarczy, możesz ją zagrać za darmo',
 NG:'nie może atakować gracza, tylko wojowników',
 NB:'nie można go zablokować',
 'NG przy wejściu':'w turze wejścia atakuje od razu, ale tylko wojowników',
 Charger:'po rzuceniu karta trafia do Twojej many zamiast na cmentarz',
 'nie można go wybrać':'przeciwnik nie może go wskazać zaklęciem ani efektem',
};
// Zdolności, które mogą stać w wyliczeniu po przecinku przed resztą opisu.
const listed=/^(B|SA|DB|TB|SL|ST|NG|NB|PA\+\d+|NG przy wejściu|nie blokuje|nie można go wybrać(?: ani zakręcić| zaklęciem ani efektem)?)(?:, |$)/;
// Przecinek przed warunkiem należy do zdolności: „SA, gdy masz …”.
const condition=/^(?:gdy (?!przeciwnik |zakręcony)|jeśli )/;
const power=word=>/^PA\+(\d+)$/.exec(word)?.[1];

function explain(row){
 if(Object.hasOwn(hints,row))return hints[row];
 if(power(row))return '+'+power(row)+' siły, gdy atakuje';
 const target=/^EW: (.+)$/.exec(row)?.[1];
 if(target)return 'ewolucja: połóż na swojego wojownika '+target+'; nie czeka z atakiem';
 // Skrót w środku zdania, np. „Twój wojownik ma SL …”.
 const found=new Set(row.match(/(?<![\p{L}])(?:B|SA|DB|TB|SL|NB|NG)(?![\p{L}])/gu)??[]);
 return [...found].map(word=>word+': '+hints[word]).join('; ');
}

export function abilityRows(text){
 const rows=[];
 for(let part of String(text??'').split(';').map(value=>value.trim()).filter(Boolean)){
  if(part.startsWith('ST. ')){rows.push('ST');part=part.slice(4);}
  for(let match;(match=listed.exec(part))&&!condition.test(part.slice(match[0].length));){rows.push(match[1]);part=part.slice(match[0].length);}
  if(part)rows.push(part);
 }
 return rows.map(row=>({text:row,hint:explain(row)}));
}
