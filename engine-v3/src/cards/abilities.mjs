// [57c] Gramatyka opisów kart: opis -> słowa kluczowe i efekty dla silnika (game.mjs).
// Opis spoza gramatyki daje null: taka karta nie wchodzi do gry, zamiast działać po cichu inaczej.

/** @type {[RegExp,string][]} */
const races=[[/^Saiyan/,'Saiyanin'],[/^Android/,'Android'],[/^Demony Mrozu/,'Demon Mrozu'],[/^Demon/,'Demon'],[/^Namecza/,'Nameczanin'],[/^Majin/,'Majin'],[/^[sS]mok/,'Smok'],[/^Ginyu Force/,'Ginyu Force'],[/^Żołnierz(?:e|a|y)? Freezera/,'Żołnierz Freezera']];
export const raceOf=word=>races.find(([pattern])=>pattern.test(word))?.[1]??null;

const keywords={B:['B'],SA:['SA'],DB:['DB'],TB:['TB'],SL:['SL'],ST:['ST'],NG:['NG'],NB:['NB'],'NG przy wejściu':['NGentry'],'nie blokuje':['noBlock'],
 'nie można go wybrać':['untargetable'],'nie można go wybrać zaklęciem ani efektem':['untargetable'],'nie można go wybrać ani zakręcić':['untargetable','untappable']};
const endings={'wraca na rękę na końcu tury':'return','niszczony na końcu tury':'destroy','niszczony na końcu Twojej następnej tury':'destroyNext','odkręca się na końcu tury':'untap'};

const n=value=>Number(value);
const opp={side:'opp'},own={side:'own'},any={side:'any'};
const op=(name,args={})=>({op:name,...args});

// Efekty (wejście, zgon, atak, zaklęcie). Kolejność ma znaczenie: pierwszy pasujący wzorzec.
/** @type {[RegExp,(match:RegExpExecArray)=>any][]} */
const effects=[
 [/^dobierz kartę$/,()=>[op('draw',{count:1})]],
 [/^dobierz (\d+)$/,m=>[op('draw',{count:n(m[1])})]],
 [/^dobierz (\d+), odrzuć (\d+)$/,m=>[op('draw',{count:n(m[1])}),op('discardOwn',{count:n(m[2])})]],
 [/^poszukaj w talii zaklęcia i weź na rękę$/,()=>[op('search',{filter:{kind:'spell'}})]],
 [/^poszukaj w talii dowolnego wojownika i weź na rękę$/,()=>[op('search',{filter:{kind:'warrior'}})]],
 [/^poszukaj w talii karty o koszcie do (\d+) i weź na rękę$/,m=>[op('search',{filter:{maxCost:n(m[1])}})]],
 [/^poszukaj (?:w talii )?(.+?)(?: w talii)?$/,m=>[op('search',{filter:raceOf(m[1])?{race:raceOf(m[1])}:{named:m[1]}})]],
 [/^zakręć wszystkich wojowników przeciwnika$/,()=>[op('tapAll')]],
 [/^zakręć wszystkich wojowników o sile do (\d+)$/,m=>[op('tapAll',{maxPower:n(m[1])})]],
 [/^zakręć do (\d+) wojowników przeciwnika$/,m=>[op('tap',{count:n(m[1]),upTo:true})]],
 [/^zakręć (\d+) wojownik(?:a|ów)(?: przeciwnika)?$/,m=>[op('tap',{count:n(m[1])})]],
 [/^zakręć wojownika o koszcie do (\d+)$/,m=>[op('tap',{count:1,maxCost:n(m[1])})]],
 [/^zakręć wojownika$/,()=>[op('tap',{count:1})]],
 [/^zniszcz wszystkich nieczarnych wojowników$/,()=>[op('destroyAll',{side:'any',notColor:'black'})]],
 [/^zniszcz wszystkich wojowników do (\d+)$/,m=>[op('destroyAll',{side:'any',maxPower:n(m[1])})]],
 [/^zniszcz wszystkich wojowników o sile do (\d+)$/,m=>[op('destroyAll',{side:'opp',maxPower:n(m[1])})]],
 [/^zniszcz wszystkich wojowników z siłą do (\d+), obu graczy$/,m=>[op('destroyAll',{side:'any',maxPower:n(m[1])})]],
 [/^zniszcz do (\d+) wojowników o sile do (\d+)$/,m=>[op('destroy',{...opp,count:n(m[1]),upTo:true,maxPower:n(m[2])})]],
 [/^zniszcz wojownika z B o sile do (\d+)$/,m=>[op('destroy',{...opp,count:1,blocker:true,maxPower:n(m[1])})]],
 [/^zniszcz wojownika z B$/,()=>[op('destroy',{...opp,count:1,blocker:true})]],
 [/^zniszcz wojownika o sile do (\d+)$/,m=>[op('destroy',{...opp,count:1,maxPower:n(m[1])})]],
 [/^zniszcz 1 zakręconego wojownika$/,()=>[op('destroy',{...opp,count:1,tapped:true})]],
 [/^zniszcz (?:1 )?wojownika$/,()=>[op('destroy',{...opp,count:1})]],
 [/^zniszcz wojownika, który zaatakował w tej turze$/,()=>[op('destroy',{...opp,count:1,attacked:true})]],
 [/^zniszcz swojego wojownika i wojownika przeciwnika$/,()=>[op('destroy',{...own,count:1}),op('destroy',{...opp,count:1})]],
 [/^zniszcz swojego wojownika i dobierz (\d+)$/,m=>[op('sacrifice',{then:[op('draw',{count:n(m[1])})]})]],
 [/^zniszcz swojego wojownika: następny kosztuje (\d+) mniej$/,m=>[op('sacrifice',{then:[op('discount',{next:n(m[1])})]})]],
 [/^zniszcz swojego Androida, .+ dostaje jego zdolności$/,()=>[op('absorb',{race:'Android'})]],
 [/^zniszcz też atakującego o koszcie do (\d+)$/,m=>[op('takeAlong',{maxCost:n(m[1])})]],
 [/^cofnij wojownika do ręki właściciela$/,()=>[op('bounce',{...any,count:1})]],
 [/^cofnij do rąk (\d+) wojowników$/,m=>[op('bounce',{...any,count:n(m[1])})]],
 [/^cofnij na rękę do (\d+) wojowników$/,m=>[op('bounce',{...any,count:n(m[1]),upTo:true})]],
 [/^cofnij na rękę wojownika o sile do (\d+)$/,m=>[op('bounce',{...any,count:1,maxPower:n(m[1])})]],
 [/^wojownik o koszcie do (\d+) wraca na rękę właściciela$/,m=>[op('bounce',{...any,count:1,maxCost:n(m[1])})]],
 [/^cofnij na rękę zakręconego wojownika i dobierz kartę$/,()=>[op('bounce',{...any,count:1,tapped:true}),op('draw',{count:1})]],
 [/^cofnij swojego wojownika na rękę i dobierz kartę$/,()=>[op('bounce',{...own,count:1}),op('draw',{count:1})]],
 [/^cofnij na rękę wszystkich wojowników o sile do (\d+)$/,m=>[op('bounceAll',{maxPower:n(m[1])})]],
 [/^cofnij wszystkich innych wojowników do rąk$/,()=>[op('bounceAll',{others:true})]],
 [/^cofnij ewolucję(?::|$)/,()=>[op('unevolve')]],
 [/^wojownik przeciwnika(?: o sile do (\d+))? idzie do jego many$/,m=>[op('toMana',{count:1,...m[1]&&{maxPower:n(m[1])}})]],
 [/^do (\d+) wojowników przeciwnika idzie do jego many$/,m=>[op('toMana',{count:n(m[1]),upTo:true})]],
 [/^przeciwnik odrzuca kartę$/,()=>[op('oppDiscard',{count:1,by:'owner'})]],
 [/^Twój (.+) kosztuje (\d+) mniej do końca gry$/,m=>[op('gameDiscount',{character:m[1],value:n(m[2])})]],
 [/^przeciwnik odrzuca (\d+) kart(?:ę|y)?$/,m=>[op('oppDiscard',{count:n(m[1]),by:'owner'})]],
 [/^przeciwnik odrzuca (\d+) losow(?:ą kartę|e karty)$/,m=>[op('oppDiscard',{count:n(m[1]),by:'random'})]],
 [/^gdy przeciwnik ma (\d+)\+ kart, odrzuca losową$/,m=>[op('oppDiscard',{count:1,by:'random',minHand:n(m[1])})]],
 [/^przeciwnik odrzuca całą rękę$/,()=>[op('oppDiscard',{count:99,by:'random'})]],
 [/^obejrzyj rękę przeciwnika i wybierz (\d+) kartę do odrzucenia$/,m=>[op('oppDiscard',{count:n(m[1]),by:'caster'})]],
 [/^przeciwnik niszczy (\d+) swoich wojowników$/,m=>[op('oppSacrifice',{count:n(m[1])})]],
 [/^przeciwnik niszczy (\d+) kartę ze swojej many i (\d+) wojownika$/,m=>[op('oppManaBurn',{count:n(m[1]),by:'owner'}),op('oppSacrifice',{count:n(m[2])})]],
 [/^zniszcz (\d+) kartę z many przeciwnika$/,m=>[op('oppManaBurn',{count:n(m[1]),by:'caster'})]],
 [/^obaj gracze zostawiają w manie po (\d+) kart\b/,m=>[op('manaLimit',{keep:n(m[1])})]],
 [/^przenieś (\d+) tarczę przeciwnika na jego cmentarz$/,m=>[op('burnShield',{count:n(m[1])})]],
 [/^przeciwnik pokazuje rękę$/,()=>[]],
 [/^skopiuj jedno jego zaklęcie i użyj$/,()=>[op('copySpell')]],
 [/^usuń z gry 1 wojownika\b/,()=>[op('exile',{count:1})]],
 [/^(\d+) kart[ay] z talii do many$/,m=>[op('deckToMana',{count:n(m[1])})]],
 [/^1 karta z talii do many, a 1 z many na rękę$/,()=>[op('deckToMana',{count:1}),op('manaToHand',{count:1})]],
 [/^karta z many na rękę$/,()=>[op('manaToHand',{count:1})]],
 [/^karta z cmentarza na rękę$/,()=>[op('recover',{from:['grave'],count:1})]],
 [/^karta z cmentarza do many$/,()=>[op('graveToMana',{count:1})]],
 [/^karta z many albo cmentarza na rękę$/,()=>[op('recover',{from:['grave','mana'],count:1})]],
 [/^(\d+) wojowników z cmentarza na rękę$/,m=>[op('recover',{from:['grave'],count:n(m[1]),kind:'warrior'})]],
 [/^(\d+) karty z cmentarza na rękę$/,m=>[op('recover',{from:['grave'],count:n(m[1])})]],
 [/^odzyskaj zaklęcie z cmentarza$/,()=>[op('recover',{from:['grave'],count:1,kind:'spell'})]],
 [/^wojownik z cmentarza wraca na rękę i odkręć swoich wojowników$/,()=>[op('recover',{from:['grave'],count:1,kind:'warrior'}),op('untapAll')]],
 [/^wojownik z cmentarza na rękę i zniszcz wojownika z B o sile do (\d+)$/,m=>[op('recover',{from:['grave'],count:1,kind:'warrior'}),op('destroy',{...opp,count:1,blocker:true,maxPower:n(m[1])})]],
 [/^wojownik o koszcie do (\d+) z cmentarza wraca na stół$/,m=>[op('summonFrom',{from:'grave',maxCost:n(m[1])})]],
 [/^wojownik o koszcie do (\d+) z many na stół$/,m=>[op('summonFrom',{from:'mana',maxCost:n(m[1])})]],
 [/^wystaw z talii wojownika o koszcie do (\d+)$/,m=>[op('summonFrom',{from:'deck',maxCost:n(m[1])})]],
 [/^obejrzyj (\d+) kart[y]? z talii, weź (\d+)$/,m=>[op('peekDeck',{look:n(m[1]),take:n(m[2])})]],
 [/^weź na rękę do (\d+) ewolucji z wierzchnich (\d+) kart talii$/,m=>[op('peekDeck',{look:n(m[2]),take:n(m[1]),evolutionOnly:true})]],
 [/^rozbij (\d+) swoją tarczę$/,m=>[op('breakOwn',{count:n(m[1])})]],
 [/^(?:podejrzyj|obejrzyj) 1 tarczę(?: przeciwnika albo swoją)?$/,()=>[op('peekShield')]],
 [/^połóż (?:kartę|(\d+) karty) z wierzchu talii na swoje tarcze$/,m=>[op('shieldFromDeck',{count:n(m[1]??1)})]],
 [/^połóż kartę z wierzchu talii na swoje tarcze i zakręć (\d+) wojownika$/,m=>[op('shieldFromDeck',{count:1}),op('tap',{count:n(m[1])})]],
 [/^odkręć wszystkich swoich wojowników$/,()=>[op('untapAll')]],
 [/^mają B do Twojej następnej tury$/,()=>[op('grantAll',{keywords:['B'],until:'ownTurn'})]],
 [/^Twoi wojownicy mają \+(\d+) do końca tury$/,m=>[op('grantAll',{power:n(m[1]),until:'turnEnd'})]],
 [/^Twoi wojownicy mogą w tej turze atakować odkręconych wojowników$/,()=>[op('grantAll',{keywords:['hunter'],until:'turnEnd'})]],
 [/^Twoi wojownicy mają SA w tej turze i wracają na rękę na końcu tury$/,()=>[op('grantAll',{keywords:['SA','returnAtEnd'],until:'turnEnd'})]],
 [/^Twoi wojownicy nie mogą być niszczeni do Twojej następnej tury$/,()=>[op('protect')]],
 [/^(?:Twoi|Twoje) (.+?) mają \+(\d+) do końca gry$/,m=>raceOf(m[1])&&[op('raceBoost',{race:raceOf(m[1]),power:n(m[2])})]],
 [/^wojownicy przeciwnika do końca jego tury nie mogą atakować$/,()=>[op('curse')]],
 [/^ewolucja w tej turze kosztuje (\d+) mniej$/,m=>[op('discount',{evolution:n(m[1])})]],
 [/^Twój wojownik nie może być zablokowany w tej turze$/,()=>[op('grant',{keywords:['NB'],until:'turnEnd'})]],
 [/^Twój wojownik nie może być atakowany do Twojej następnej tury$/,()=>[op('grant',{keywords:['unattackable'],until:'ownTurn'})]],
 [/^Twój wojownik ma SL i jest niszczony na końcu tury$/,()=>[op('grant',{keywords:['SL','destroyAtEnd'],until:'turnEnd'})]],
 [/^Twój wojownik ma \+(\d+) i SL do końca tury$/,m=>[op('grant',{power:n(m[1]),keywords:['SL'],until:'turnEnd'})]],
 [/^Twój wojownik ma DB i \+(\d+) do końca tury$/,m=>[op('grant',{power:n(m[1]),keywords:['DB'],until:'turnEnd'})]],
 [/^Twój wojownik ma \+(\d+) i DB, gdy atakuje, do końca tury$/,m=>[op('grant',{attackPower:n(m[1]),keywords:['DB'],until:'turnEnd'})]],
 [/^Twój wojownik ma PA\+(\d+) w tej turze$/,m=>[op('grant',{attackPower:n(m[1]),until:'turnEnd'})]],
 [/^Twój wojownik ma SA i \+(\d+)$/,m=>[op('grant',{power:n(m[1]),keywords:['SA'],until:'turnEnd'})]],
 [/^wojownik przeciwnika musi atakować w jego turze$/,()=>[op('provoke')]],
 [/^za każdego Twojego wojownika z siłą (\d+)\+ dobierz kartę$/,m=>[op('drawPerStrong',{power:n(m[1])})]],
 [/^2 wojowników do końca tury zamienia się siłą$/,()=>[op('swapPower')]],
 [/^zamień się siłą z wojownikiem$/,()=>[op('swapSelf')]],
 [/^przejmij wojownika o sile do (\d+)\b/,m=>[op('steal',{maxPower:n(m[1])})]],
 [/^zamień do (\d+) kart między ręką a maną$/,m=>[op('handManaSwap',{count:n(m[1])})]],
 [/^Twój wojownik może od razu ewoluować za (\d+) mniej$/,m=>[op('quickEvolve',{discount:n(m[1])})]],
];

function effect(text,all){
 const choose=/^wybierz jedno: (.+)$/.exec(text);
 if(choose){
  const labels=choose[1].split(/, | albo /),options=labels.map(label=>effect(label,all));
  return options.every(Boolean)?[op('modes',{count:1,options,labels})]:null;
 }
 const both=/^dwa z efektów (.+)$/.exec(text);
 if(both){
  // Nazwa karty stoi w dopełniaczu; te same możliwości co na tamtej karcie, ale dwie różne.
  const source=all.find(card=>card.text.includes('wybierz jedno: ')&&both[1].endsWith(card.name.split(' ').at(-1)));
  const modes=source&&effect(source.text.slice(source.text.indexOf('wybierz jedno: ')),all);
  return modes?[{...modes[0],count:2}]:null;
 }
 for(const [pattern,build] of effects){const match=pattern.exec(text);if(match)return build(match)||null;}
 return null;
}

// Stałe zdolności zależne od stołu albo przebiegu gry. `__` to przecinek należący do zdolności.
/** @type {[RegExp,(match:RegExpExecArray)=>any][]} */
const statics=[
 [/^PA\+(\d+)$/,m=>({type:'pa',value:n(m[1])})],
 [/^\+(\d+) za każdego innego (.+)$/,m=>raceOf(m[2])&&{type:'perOther',value:n(m[1]),race:raceOf(m[2])}],
 [/^\+(\d+) za każdą rozbitą swoją tarczę$/,m=>({type:'perBrokenShield',value:n(m[1])})],
 [/^przy ataku \+(\d+) za każdą czerwoną kartę na Twoim cmentarzu$/,m=>({type:'perGraveColor',value:n(m[1]),color:'red'})],
 [/^\+(\d+)__gdy Twoja tarcza została rozbita w tej grze$/,m=>({type:'ifShieldBroken',value:n(m[1])})],
 [/^\+(\d+)__gdy masz (.+)$/,m=>({type:'ifOwn',power:n(m[1]),name:m[2]})],
 [/^\+(\d+) i DB__gdy masz (.+)$/,m=>({type:'ifOwn',power:n(m[1]),keyword:'DB',name:m[2]})],
 [/^SA__gdy masz (.+)$/,m=>({type:'ifOwn',keyword:'SA',name:m[1]})],
 [/^dobierz kartę__gdy masz (.+)$/,m=>({type:'enterIfOwn',name:m[1]})],
 [/^\+(\d+) przeciw Majinom$/,m=>({type:'versus',value:n(m[1]),race:'Majin'})],
 [/^\+(\d+) po każdej wygranej walce$/,m=>({type:'onWin',power:n(m[1])})],
 [/^po wygranej walce odkręca się$/,()=>({type:'onWin',untap:true})],
 [/^niszczony po wygranej walce$/,()=>({type:'onWin',destroy:true})],
 [/^po ataku zostaje odkręcony raz na turę$/,()=>({type:'untapAfterAttack'})],
 [/^atakuje w każdej turze(?:__jeśli może)?$/,()=>({type:'mustAttack'})],
 [/^może atakować odkręconych wojowników$/,()=>({type:'hunter'})],
 [/^nie blokują go wojownicy do (\d+)$/,m=>({type:'blockLimit',maxPower:n(m[1])})],
 [/^nie blokują go wojownicy słabsi niż (\d+)$/,m=>({type:'blockLimit',maxPower:n(m[1])-1})],
 [/^nie blokują go wojownicy o koszcie do (\d+)$/,m=>({type:'blockLimit',maxCost:n(m[1])})],
 [/^gdy zakręcony__przeciwnik musi atakować jego$/,()=>({type:'taunt'})],
 [/^(?:Twoi|Twoje) (.+?) mają \+(\d+)$/,m=>raceOf(m[1])&&{type:'aura',race:raceOf(m[1]),power:n(m[2])}],
 [/^(?:Twoi|Twoje) (.+?) mają SA$/,m=>raceOf(m[1])&&{type:'aura',race:raceOf(m[1]),keyword:'SA'}],
 [/^Twój (.+) ma \+(\d+)$/,m=>({type:'aura',character:m[1],power:n(m[2])})],
 [/^Twoje zaklęcia kosztują (\d+) mniej$/,m=>({type:'cheaper',kind:'spell',value:n(m[1])})],
 [/^(?:Twoje |Twoi )?(.+?) kosztują (\d+) mniej$/,m=>raceOf(m[1])&&{type:'cheaper',race:raceOf(m[1]),value:n(m[2])}],
 [/^Twój (.+) kosztuje (\d+) mniej$/,m=>({type:'cheaper',character:m[1],value:n(m[2])})],
 [/^przeciwnik rzuca tylko żółte zaklęcia$/,()=>({type:'spellLock',color:'yellow'})],
 [/^rozbite tarcze idą na cmentarz$/,()=>({type:'burnsShields'})],
 [/^wygrywa walkę z wojownikami z B$/,()=>({type:'beatsBlockers'})],
];
// „zgon:”, które nie jest efektem, tylko zmienia miejsce, do którego idzie zniszczona karta.
const deathZones={'wraca na rękę':'hand','idzie do many':'mana','wraca do many odkręcony':'mana'};
const triggers=/(?:^|, )(wejście|zgon|przy ataku): (.+)$/;

export function compileCard(card,all=[card]){
 const def=/** @type {any} */({id:card.id,name:card.name,kind:card.kind,color:card.color,cost:card.cost,power:card.power??0,character:card.character??'',race:card.race??'',
  keywords:[],statics:[],evolves:null,enter:[],attack:[],death:[],deathZone:null,spell:[],charger:false,endOfTurn:null});
 let text=card.text.trim();
 if(card.kind==='spell'){
  if(text.startsWith('ST. ')){def.keywords.push('ST');text=text.slice(4);}
  for(const part of text.split('; ').filter(Boolean)){
   if(part==='Charger'){def.charger=true;continue;}
   const ops=effect(part,all);if(!ops)return null;
   def.spell.push(...ops);
  }
  return def;
 }
 const joined=text.replace(/, (gdy(?! przeciwnik)|jeśli) /g,'__$1 ').replace('gdy zakręcony, ','gdy zakręcony__');
 for(const part of joined.split('; ').filter(Boolean)){
  if(part==='bazowa')continue;
  const evolution=/^EW: (.+)$/.exec(part);
  if(evolution){def.evolves=evolution[1].split(' albo ');continue;}
  const trigger=triggers.exec(part);
  let head=part;
  if(trigger){
   head=part.slice(0,trigger.index);
   const [,when,body]=trigger;
   if(when==='zgon'&&Object.hasOwn(deathZones,body))def.deathZone=deathZones[body];
   else{
    const ops=effect(body,all);if(!ops)return null;
    def[{wejście:'enter',zgon:'death','przy ataku':'attack'}[when]].push(...ops);
   }
  }
  for(const word of head.split(', ').filter(Boolean)){
   if(Object.hasOwn(keywords,word)){def.keywords.push(...keywords[word]);continue;}
   if(Object.hasOwn(endings,word)){def.endOfTurn=endings[word];continue;}
   let found=null;
   for(const [pattern,build] of statics){const match=pattern.exec(word);if(match){found=build(match);break;}}
   if(!found)return null;
   def.statics.push(found);
  }
 }
 return def;
}

// [57n] Kreator: które zdanie odrzuciło opis (to, co dzieli `; `, silnik czyta osobno).
export function badSentence(card,all=[card]){
 if(compileCard(card,all))return null;
 return card.text.trim().split('; ').filter(Boolean).find(part=>!compileCard({...card,text:part},all))??card.text;
}
// Ściąga dla kreatora, wprost z wzorców powyżej, więc nie rozjeżdża się z parserem. N = liczba, … = nazwa.
/** @param {[RegExp,unknown]} entry */
const readable=([pattern])=>pattern.source.slice(1).replace('(?::|$)','').replace(/\$$/,'').replace(/\\b/g,'').replace(/__/g,', ')
 .replace(/\(\\d\+\)/g,'N').replace(/\(\.\+\??\)/g,'…').replace(/\(\?:([^()]*)\)\?/g,'[$1]').replace(/\(\?:/g,'(').replace(/\\\+/g,'+');
export const abilityPatterns={
 'Układ opisu':['zdolności oddziela „; ”, słowa kluczowe „, ”','wejście: efekt','zgon: efekt albo '+Object.keys(deathZones).join(' / '),'przy ataku: efekt',
  'EW: postać [albo postać]','bazowa','zaklęcie: [ST. ]efekt; efekt; Charger','wybierz jedno: efekt albo efekt','dwa z efektów <nazwa karty z „wybierz jedno”>'],
 'Słowa kluczowe':[...Object.keys(keywords),...Object.keys(endings)],
 'Zdolności stałe':statics.map(readable),
 'Efekty':effects.map(readable),
};
