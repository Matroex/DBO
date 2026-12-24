// Kafelek karty [57a]. Bez wgranej ilustracji pokazuje tymczasowy widok: ramkę w kolorze i napisy (grafiki: [57d]).
import {artSource} from '/legacy-ui.mjs';

export const rarityNames={common:'Common',uncommon:'Uncommon',rare:'Rare',very_rare:'Very Rare',super_rare:'Super Rare'};
export const raritySigns={common:'●',uncommon:'◆',rare:'★',very_rare:'✪',super_rare:'❖'};
export const colorNames={yellow:'Żółty',blue:'Niebieski',black:'Czarny',green:'Zielony',red:'Czerwony'};

const el=(tag,className,text)=>{const node=document.createElement(tag);node.className=className;if(text!==undefined)node.textContent=text;return node;};
export function cardTile(card,{holo=false,locked=false,onClick}={}){
 const tile=el(onClick?'button':'div','dbo-card dbo-card-'+card.color+(holo?' is-holo':'')+(locked?' is-locked':''));
 if(onClick){tile.type='button';tile.onclick=onClick;}
 const art=el('span','dbo-card-art');
 if(card.image){const img=el('img','');img.alt='';img.loading='lazy';img.src=artSource(card.image);art.append(img);}
 else art.append(el('span','dbo-card-placeholder',card.kind==='spell'?'✦':'?'));
 tile.append(
  el('span','dbo-card-cost',card.cost===undefined?'':String(card.cost)),
  el('span','dbo-card-name',card.name),art,
  el('span','dbo-card-text',card.text??''),
  el('span','dbo-card-foot',(card.kind==='spell'?'Zaklęcie':String(card.power??''))+' · '+raritySigns[card.rarity]));
 tile.title=card.name+' · '+rarityNames[card.rarity]+(holo?' · Holo':'')+(locked?' · jeszcze niezdobyta':'');
 return tile;
}
