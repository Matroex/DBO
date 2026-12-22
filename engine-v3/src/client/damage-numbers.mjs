// Liczby obrażeń w oknie walki, wzór: docs/design/liczby-obrazen.html.
export function damageKind(event){
 if(event.kind==='dodge'||!(event.damage>0))return null;
 if(event.side==='enemy')return 'hurt';
 if(event.kind==='technique')return event.critical?'tcrit':'tech';
 return event.critical?'crit':'hit';
}
// Wpisy dziennika nowsze niż ostatnio narysowany stan. Pierwszy rzut oka, nadrabianie i długa przerwa nie odtwarzają zaległych ciosów.
export function freshHits(battle,since){
 if(since==null||battle.behindMs||battle.processedThrough-since>5000)return [];
 return (battle.log??[]).filter(event=>event.at>since);
}
export const damageMs=kind=>kind.endsWith('crit')?1200:1000;
// Szerokości cyfry, spacji i minusa w em (Arial Black).
const DIGIT=.697,SPACE=.3,MINUS=.38;
// Przesunięcie w pionie (em) i obrót każdego znaku: to rytm cyfr mówi, jaki to cios.
const rhythm={
 crit:(i,n)=>[-.34*i/n,i%2?7:-7],
 tech:i=>[-.13*Math.sin(i*1.5),i%2?-4:4],
 tcrit:(i,n)=>[-.3*i/n-.1*(i%2),i%2?9:-8],
 hurt:(i,n)=>[.3*i/n-.12,[5,11,3,14][i%4]]
};
// text to sformatowana liczba z minusem (cyfry, spacje, „-”), więc trafia do znaczników bez ucieczki.
export function damageSvg(kind,text){
 const glyphs=[...text],width=glyphs.reduce((sum,g)=>sum+(/\s/.test(g)?SPACE:g==='-'?MINUS:DIGIT),0);
 let y=0,shape='';
 if(rhythm[kind]){
  const places=glyphs.map((_,i)=>rhythm[kind](i,glyphs.length));
  shape=' dy="'+places.map(([next])=>{const step=(next-y).toFixed(3)+'em';y=next;return step;}).join(' ')+'" rotate="'+places.map(p=>p[1]).join(' ')+'"';
 }
 const copy=name=>'<text class="'+name+'" x="50%" y="'+(kind.endsWith('crit')?1.08:.94)+'em"'+shape+'>'+text.replace(/\s/g,'\u00a0')+'</text>';
 return '<svg aria-hidden="true" class="world-damage '+kind+'" style="--w:'+width.toFixed(2)+'">'+(kind==='hit'?'':copy('o'))+copy('f')+'</svg>';
}

// A card is reused by the next wave: drop the old enemy's numbers before showing this one's hits.
export function showEnemyHits(layer,key,hits,show){
 if(layer.dataset.key!==key){layer.dataset.key=key;layer.replaceChildren();}
 for(const hit of hits)if(hit.side==='hero'&&hit.enemy===key)show(layer,damageKind(hit),hit.damage);
}
