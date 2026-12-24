// Kafelek karty [57a]. Bez wgranej ilustracji pokazuje tymczasowy widok: ramkę w kolorze i napisy (grafiki: [57d]).
import {artSource} from '/legacy-ui.mjs';

export const rarityNames={common:'Common',uncommon:'Uncommon',rare:'Rare',very_rare:'Very Rare',super_rare:'Super Rare'};
export const raritySigns={common:'●',uncommon:'◆',rare:'★',very_rare:'✪',super_rare:'❖'};
export const colorNames={yellow:'Żółty',blue:'Niebieski',black:'Czarny',green:'Zielony',red:'Czerwony'};

const el=(tag,className,text)=>{const node=document.createElement(tag);node.className=className;if(text!==undefined)node.textContent=text;return node;};
export function cardTile(card,{holo=false,locked=false,onClick}={}){
 // Ramka ewolucji jest tymczasowa do czasu grafik z [57d]; napis na pasku nakłada gra.
 const evolves=/(?:^|; )EW: ([^;]+)/.exec(card.text??'')?.[1];
 const tile=el(onClick?'button':'div','dbo-card dbo-card-'+card.color+(evolves?' is-evo':'')+(holo?' is-holo':'')+(locked?' is-locked':''));
 if(onClick){tile.type='button';tile.onclick=onClick;}
 const art=el('span','dbo-card-art');
 if(card.image){const img=el('img','');img.alt='';img.loading='lazy';img.src=artSource(card.image);art.append(img);}
 else art.append(el('span','dbo-card-placeholder',card.kind==='spell'?'✦':'?'));
 const foot=el('span','dbo-card-foot');
 foot.append(el('span','dbo-card-power',card.kind==='spell'?'Zaklęcie':String(card.power??'')),el('span','',raritySigns[card.rarity]));
 tile.append(
  el('span','dbo-card-cost',card.cost===undefined?'':String(card.cost)),
  el('span','dbo-card-name',card.name),art,
  ...evolves?[el('span','dbo-card-evo','Ewolucja: '+evolves)]:[],
  el('span','dbo-card-text',card.text??''),foot);
 tile.title=card.name+' · '+rarityNames[card.rarity]+(holo?' · Holo':'')+(locked?' · jeszcze niezdobyta':'');
 return tile;
}
