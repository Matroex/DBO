import test from 'node:test';
import assert from 'node:assert/strict';
import {validateCardRules,rollCardDrop,openPack,rarities,cardItemId,boosterId,holoBoosterId,deckLegal,starterDeck} from '../src/content/card-rules.mjs';
import {keepImages,addNew,assertCardList,newCardError} from '../public/card-form.mjs';
import {abilityPatterns} from '../src/cards/abilities.mjs';

const rules=()=>({enabled:true,dropPct:0.1,holoMultiplier:10,
 rarityWeights:{common:50,uncommon:28,rare:14,very_rare:6.5,super_rare:1.5},boosterTopWeights:{very_rare:80,super_rare:20},
 dust:{common:5,uncommon:15,rare:50,very_rare:200,super_rare:1000},
 cards:rarities.map(rarity=>({id:'karta-'+rarity.replace('_','-'),name:rarity,kind:'warrior',color:'red',cost:1,power:1000,rarity,text:''}))});

test('card rules: a disabled system may be empty, an enabled one needs a card of every drawn rarity',()=>{
 validateCardRules({...rules(),enabled:false,cards:[]});
 validateCardRules(rules());
 assert.throws(()=>validateCardRules({...rules(),cards:rules().cards.filter(c=>c.rarity!=='super_rare')}),/invalid_content_definition/);
 assert.throws(()=>validateCardRules({...rules(),cards:[...rules().cards,rules().cards[0]]}),/invalid_content_definition/);
 assert.throws(()=>validateCardRules({...rules(),dropPct:101}),/invalid_content_definition/);
});

test('hidden card drop: 0.1%, raised by the hidden drop bonus, nothing and no randomness while disabled',()=>{
 const at=value=>()=>value;
 assert.equal(rollCardDrop(rules(),0,at(0.00099)).length,1);
 assert.equal(rollCardDrop(rules(),0,at(0.0011)).length,0);
 assert.equal(rollCardDrop(rules(),100,at(0.0019))[0].itemId,cardItemId);
 const fail=()=>assert.fail('rolled');
 assert.deepEqual(rollCardDrop({...rules(),enabled:false},0,fail),[]);
 assert.deepEqual(rollCardDrop(null,0,fail),[]);
});

test('rarity odds match the weights exactly over every possible roll',()=>{
 const counts={};
 // Wagi w tysięcznych sumują się do 100000; każdy możliwy wynik pierwszego losowania raz.
 for(let ticket=0;ticket<100000;ticket+=100){
  let first=true;
  const [card]=openPack(rules(),cardItemId,()=>first?(first=false,ticket):0);
  counts[card.cardId]=(counts[card.cardId]??0)+1;
 }
 assert.deepEqual(counts,{'karta-common':500,'karta-uncommon':280,'karta-rare':140,'karta-very-rare':65,'karta-super-rare':15});
});

test('booster: nine normal draws and a guaranteed Very Rare or Super Rare; the holo booster is all holo',()=>{
 // Zawsze najniższy los: zwykłe losowania dają Common, gwarantowane Very Rare. Najwyższy: Super Rare.
 const low=openPack(rules(),boosterId,()=>0),high=openPack(rules(),boosterId,n=>n-1);
 assert.deepEqual(low.map(c=>c.cardId),[...Array(9).fill('karta-common'),'karta-very-rare']);
 assert.deepEqual(high.map(c=>c.cardId),Array(10).fill('karta-super-rare'));
 assert.ok(low.every(c=>!c.holo));
 const holo=openPack(rules(),holoBoosterId,()=>0);
 assert.equal(holo.length,10);assert.ok(holo.every(c=>c.holo));
});

test('card images: only paths the game can show; re-import keeps an uploaded illustration', () => {
 const withImage=image=>({...rules(),cards:rules().cards.map(c=>({...c,image}))});
 for(const image of ['','assets/items/karta-dbo.png','assets/custom/'+'a'.repeat(64)+'.png'])validateCardRules(withImage(image));
 for(const image of ['assets/cards/a.png','assets/items/a.svg','assets/custom/a.png','https://x/a.png'])assert.throws(()=>validateCardRules(withImage(image)),/invalid_content_definition/);
 assert.deepEqual(keepImages([{id:'a',image:'old'},{id:'b',image:'old'}],[{id:'a'},{id:'b',image:'new'},{id:'c'}]),[{id:'a',image:'old'},{id:'b',image:'new'},{id:'c'}]);
});

test('deck limits: from 40 to 50, at most 4 copies, only cards still in the album',()=>{
 const deck=Object.fromEntries(Array.from({length:10},(_,i)=>['c'+i,4])),owned=new Map(Object.keys(deck).map(id=>[id,4]));
 assert.ok(deckLegal(deck,owned));
 assert.ok(!deckLegal({...deck,c0:3},owned));
 const big={...deck,c10:4,c11:4,c12:2},all=new Map(Object.keys({...big,c13:1}).map(id=>[id,4]));
 assert.ok(deckLegal(big,all));
 assert.ok(!deckLegal({...big,c13:1},all));
 assert.ok(!deckLegal({...deck,c0:5,c1:3},new Map([...owned,['c0',5]])));
 assert.ok(!deckLegal(deck,new Map([...owned,['c0',3]])));
});

test('starter deck: 40 weak cards of the race colour, spread evenly, uncommons only when needed',()=>{
 const card=(id,rarity,extra={})=>({id,color:'red',rarity,cost:1,power:1000,text:'',...extra});
 const commons=Array.from({length:12},(_,i)=>card('c'+i,'common'));
 const list={cards:[...commons,card('evo','common',{text:'EW: Goku'}),card('blue','common',{color:'blue'}),card('u','uncommon'),card('r','rare')]};
 const deck=starterDeck(list,'red');
 assert.equal(Object.values(deck).reduce((a,b)=>a+b),40);
 assert.deepEqual(Object.keys(deck).sort(),commons.map(c=>c.id).sort());
 assert.ok(Object.values(deck).every(n=>n===3||n===4));
 assert.ok(starterDeck({cards:[...commons.slice(0,9),card('u','uncommon')]},'red').u);
 assert.equal(starterDeck({cards:commons.slice(0,9)},'red'),null);
 assert.equal(starterDeck(list,undefined),null);
});

test('an ability sentence the engine cannot read is rejected and named with its card',()=>{
 const withText=(text,extra={})=>({...rules(),cards:rules().cards.map((c,i)=>i?c:{...c,text,...extra})});
 validateCardRules(withText('B; wejście: dobierz kartę'));
 const reject=(data,sentence)=>assert.throws(()=>validateCardRules(data),e=>e.message==='invalid_content_definition'&&e.details.cards[0].id==='karta-common'&&e.details.cards[0].sentence===sentence);
 reject(withText('B; wejście: zatańcz'),'wejście: zatańcz');
 // Wyłączony system też nie przyjmuje takiej karty.
 reject({...withText('Charger; zjedz obiad',{kind:'spell',power:undefined}),enabled:false},'zjedz obiad');
 assert.equal(Object.values(abilityPatterns).flat().filter(text=>/\\|\(\?|\^/.test(text)).join(' | '),'');
});

test('import adds only cards with new ids and leaves existing ones alone',()=>{
 const current=[{id:'a',name:'A',cost:1}];
 const result=addNew(current,[{id:'a',name:'Inna',cost:9},{id:'b',name:'B'},{id:'b',name:'B2'}]);
 assert.deepEqual(result,{cards:[current[0],{id:'b',name:'B'}],added:1,skipped:2});
});

test('import rejects a list with a card without text before it can break the form',()=>{
 assertCardList([{id:'a',name:'A',text:''}]);
 for(const list of [[],[{id:'a',name:'A'}],[{id:'a',name:'A',text:5}]])assert.throws(()=>assertCardList(list),/lista kart/);
});

test('new card form names the field that breaks a server limit',()=>{
 const card={id:'a',name:'A',kind:'warrior',cost:99,power:1e6,text:''};
 assert.equal(newCardError(card,[]),null);
 for(const [patch,field] of [[{name:'x'.repeat(81)},/^Nazwa/],[{character:'x'.repeat(61)},/^Postać/],[{race:'x'.repeat(61)},/^Rasa/],[{cost:100},/^Koszt/],[{power:1e6+1},/^Siła/]])
  assert.match(newCardError({...card,...patch},[]),field);
});
