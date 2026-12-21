import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

// W grze serwer udostępnia moduły klienta pod wspólnym adresem z public/.
const ui=readFileSync(new URL('../public/legacy-ui.mjs',import.meta.url),'utf8')
 .replaceAll(/from '\.\/(item-categories|display-number|bonus-labels)\.mjs'/g,(_,name)=>"from '"+new URL('../src/client/'+name+'.mjs',import.meta.url).href+"'");
const {itemArtMarkup}=await import('data:text/javascript;base64,'+Buffer.from('const document={addEventListener(){}};\n'+ui).toString('base64'));
const image='assets/items/pvp-500-buty.png';
test('Filigran: jakość niezależna od poziomu, wspólny efekt od +9',()=>{
 for(const slot of ['bron','zbroja','opaska','pas','rekawice','kolczyki','pierscien','naszyjnik','buty']){
  for(const [q,quality_id] of ['common','uncommon','rare','epic','legendary'].entries()){
   const draw=upgrade_level=>itemArtMarkup({definition:{slot,image},quality_id,upgrade_level});
   for(const level of [0,5,6,7,8,9,10,11,18]){
    const html=draw(level);
    assert.ok(html.includes('rim-'+q));
    assert.equal(html.includes('dbi-enhance-glow'),level>=6);
    assert.equal((html.match(/<dbi-sparks /g)??[]).length,level>=6?1:0);
    if(level>=6)assert.ok(html.includes('data-tier="'+Math.min(9,level)+'"'));
    if(level>=6)assert.ok(html.includes('dbi-enhance-'+Math.min(level,9)));
    if(level>9)assert.equal(html,draw(9));
   }
  }
 }
});
test('Filigran: zachowanie znacznika materiału i zwykłych ikon',()=>{
 const material={definition:{slot:'materiał',name:'George +',image}};
 assert.doesNotMatch(itemArtMarkup(material),/dbi-rim/);
 for(const definition_id of ['george','george-plus','high-tower-chest']){
  const html=itemArtMarkup({...material,definition_id,upgrade_level:7});
  assert.match(html,/material-plus/);
  assert.match(html,/dbi-enhance-7/);
 }
 assert.doesNotMatch(itemArtMarkup({definition:{slot:'energia',image}}),/dbi-rim|dbi-enhance/);
});
