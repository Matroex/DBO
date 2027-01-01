// Karty DBOIdle [57a]: przełącznik systemu, szanse losowania, Pył i lista kart. Edycja: Kreator → Karty DBOIdle.
import {rollLoot} from '../../dist/domain/loot.js';
import {badSentence} from '../cards/abilities.mjs';
import {revisionDefinitions,publishedRevisionId} from './content-cache.mjs';
import {ownValue} from '../../dist/domain/own.js';

export const cardRuleId='card_rules';
export const cardItemId='karta-dbo',boosterId='booster-dbo',holoBoosterId='booster-holo-dbo';
export const cardItemIds=[cardItemId,boosterId,holoBoosterId];
export const rarities=['common','uncommon','rare','very_rare','super_rare'];
export const cardColors=['yellow','blue','black','green','red'];
export const boosterSize=10;
export const deckMin=40,deckMax=50,copyLimit=4,deckLimit=5;
export const raceColors={saiyan:'yellow',ziemianin:'blue','demon-mrozu':'black',nameczanin:'green',majin:'red'};

const record=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const need=ok=>{if(!ok)throw Error('invalid_content_definition');};
const num=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const whole=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const text=(v,max,min=0)=>typeof v==='string'&&v.length>=min&&v.length<=max;
const cardKeys=['id','name','kind','color','cost','power','rarity','text','character','race','image'];

function validateWeights(weights,keys){
 need(record(weights)&&Object.keys(weights).every(k=>keys.includes(k))&&keys.every(k=>num(weights[k],0,100))&&keys.some(k=>weights[k]>0));
}
export function validateCardRules(data){
 need(record(data)&&Object.keys(data).every(k=>['enabled','dropPct','rarityWeights','boosterTopWeights','dust','holoMultiplier','cards'].includes(k)));
 need(typeof data.enabled==='boolean'&&num(data.dropPct,0,100)&&whole(data.holoMultiplier,1,1000));
 validateWeights(data.rarityWeights,rarities);
 validateWeights(data.boosterTopWeights,['very_rare','super_rare']);
 need(record(data.dust)&&Object.keys(data.dust).length===rarities.length&&rarities.every(r=>whole(data.dust[r],1,1e9)));
 need(Array.isArray(data.cards)&&data.cards.length<=2000);
 const seen=new Set();
 for(const c of data.cards){
  need(record(c)&&Object.keys(c).every(k=>cardKeys.includes(k)));
  need(typeof c.id==='string'&&/^[a-z0-9][a-z0-9-]{0,63}$/.test(c.id)&&!seen.has(c.id));seen.add(c.id);
  need(text(c.name,80,1)&&['warrior','spell'].includes(c.kind)&&cardColors.includes(c.color)&&rarities.includes(c.rarity));
  need(whole(c.cost,0,99)&&(c.kind==='spell'?c.power===undefined:whole(c.power,0,1e6))&&text(c.text,400));
  need([c.character,c.race].every(v=>v===undefined||text(v,60)));
  // Te same ścieżki, które wyświetla artSource (public/legacy-ui.mjs).
  need(c.image===undefined||c.image===''||text(c.image,200)&&/^assets\/(?:items\/[A-Za-z0-9_.-]+\.(?:png|webp|jpe?g|gif)|custom\/[a-f0-9]{64}\.png)$/i.test(c.image));
 }
 // [57n] Zdanie spoza gramatyki silnika nie przejdzie zapisu ani publikacji: taka karta nie weszłaby do gry.
 const unread=data.cards.flatMap(c=>{const sentence=badSentence(c,data.cards);return sentence===null?[]:[{id:c.id,name:c.name,sentence}];});
 if(unread.length)throw Object.assign(Error('invalid_content_definition'),{details:{cards:unread.slice(0,10)}});
 // Włączony system nie może wylosować rzadkości, w której nie ma żadnej karty.
 if(data.enabled)for(const weights of [data.rarityWeights,data.boosterTopWeights])
  for(const [rarity,weight] of Object.entries(weights))need(!weight||data.cards.some(c=>c.rarity===rarity));
 return structuredClone(data);
}
export async function loadCardRules(c,revisionId){
 return (await revisionDefinitions(c,revisionId,'combat_rules',[cardRuleId])).get(cardRuleId)??null;
}
export const publishedCardRules=async c=>loadCardRules(c,await publishedRevisionId(c));
// Drop w walce: zasady rewizji walki, ale wyłączenie systemu działa od razu także w trwających walkach.
export async function dropCardRules(c,revisionId){
 const pinned=await loadCardRules(c,revisionId);
 return pinned?.enabled&&(await publishedCardRules(c))?.enabled?pinned:null;
}
// Ukryty drop jednej karty; zwiększa go ten sam bonus co szkatułki. Wyłączony system nie zużywa losowania.
export function rollCardDrop(rules,hiddenPct,random){
 if(!rules?.enabled||!rules.cards.length)return [];
 return rollLoot([{itemId:cardItemId,quantity:1,chancePct:rules.dropPct}],{gearPct:0,chipPct:0,spiritPct:0,doublePct:0,relativePct:hiddenPct},random);
}
// Talia nadaje się do gry: od 40 do 50 kart z listy, najwyżej 4 kopie, wszystkie nadal w albumie (`owned`: id -> sztuki).
export function deckLegal(deck,owned){
 const entries=Object.entries(deck);
 const total=entries.reduce((sum,[,n])=>sum+n,0);
 return total>=deckMin&&total<=deckMax&&entries.every(([id,n])=>n>=1&&n<=copyLimit&&n<=(owned.get(id)??0));
}
// Talia startowa: słabsze karty koloru (bez ewolucji, bo nie miałyby na co wejść), po jednej kopii w kółko.
// Uncommon dochodzą tylko, gdy Common nie wystarczą. Zwraca null, gdy kart jest za mało.
export function starterDeck(rules,color){
 const pool=rarity=>rules.cards.filter(c=>c.color===color&&c.rarity===rarity&&!c.text.includes('EW:'))
  .sort((a,b)=>a.cost-b.cost||(a.power??0)-(b.power??0)||a.id.localeCompare(b.id));
 const cards=pool('common');
 if(cards.length*copyLimit<deckMin)cards.push(...pool('uncommon'));
 if(!color||cards.length*copyLimit<deckMin)return null;
 const deck={};
 for(let i=0;i<deckMin;i++){const {id}=cards[i%cards.length];deck[id]=(ownValue(deck,id)??0)+1;}
 return deck;
}
// `roll(n)` zwraca liczbę całkowitą z [0, n). Wagi mają do trzech miejsc po przecinku.
function weighted(weights,roll){
 const keys=Object.keys(weights),size=key=>Math.round(weights[key]*1000);
 let left=roll(keys.reduce((sum,key)=>sum+size(key),0));
 for(const key of keys){if(left<size(key))return key;left-=size(key);}
 throw Error('Invalid card weights');
}
function drawCard(rules,weights,roll){
 const rarity=weighted(weights,roll),pool=rules.cards.filter(c=>c.rarity===rarity);
 return pool[roll(pool.length)].id;
}
// Zawartość przedmiotu: karta to jedno losowanie, Booster to 9 zwykłych i 1 gwarantowana Very Rare albo Super Rare.
export function openPack(rules,itemId,roll){
 const draw=weights=>({cardId:drawCard(rules,weights,roll),holo:itemId===holoBoosterId});
 if(itemId===cardItemId)return [draw(rules.rarityWeights)];
 return [...Array.from({length:boosterSize-1},()=>draw(rules.rarityWeights)),draw(rules.boosterTopWeights)];
}
