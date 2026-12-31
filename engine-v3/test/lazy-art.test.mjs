import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorldForms} from '../public/world-forms.mjs';

const images=[];
globalThis.Image=class{
 constructor(){this.listeners=[];images.push(this);}
 addEventListener(type,fn){if(type==='load')this.listeners.push(fn);}
};
const requested=()=>images.map(image=>image.src?.split('/').pop()).filter(Boolean);
const atlases=['terrain-v411.png','terrain-v452.webp','terrain-details-v452.png','marble.png'];

test('[L7] atlasy terenu pobiera dopiero pierwsze rysowanie, a doczytany atlas odrysowuje mapę',async()=>{
 await import('../public/world-editor-renderer.mjs');
 const renderer=globalThis.DBIEditorTerrain;
 let redraws=0;renderer.onReady(()=>{redraws++;});
 assert.deepEqual(requested(),[]);
 const map={sizeX:10,sizeY:10,terrain:{version:1,tiles:Array(100).fill(0)}};
 const ctx=new Proxy({},{get:(target,key)=>target[key]??(()=>ctx),set:(target,key,value)=>{target[key]=value;return true;}});
 renderer.draw(ctx,map);renderer.draw(ctx,map);
 assert.deepEqual(requested(),atlases);
 const atlas=images.find(image=>image.src?.endsWith('terrain-v411.png'));
 for(const load of atlas.listeners)load();
 assert.equal(redraws,1);
});

test('[L7] sylwetkę pobiera dopiero forma, która ją rysuje, a pierwsza przemiana na nią czeka',t=>{
 globalThis.matchMedia=()=>({matches:false});
 t.after(()=>delete globalThis.matchMedia);
 const before=requested().length;
 const forms=createWorldForms();
 forms.setUnlocked('1',['kaioken','ssj4']);
 forms.set('kaioken');
 assert.equal(requested().length,before);
 forms.set('ssj4');
 const body=images.find(image=>image.src?.endsWith('body-kaioken.png'));
 assert.ok(body);
 const ctx=new Proxy({},{get:(target,key)=>target[key]??(()=>ctx),set:(target,key,value)=>{target[key]=value;return true;}});
 const draw=()=>forms.draw(ctx,{},0,0,1000);
 body.complete=false;
 draw();// arkusz formy zamówiony
 images.at(-1).naturalWidth=576;
 assert.equal(draw(),false);
 body.complete=true;
 assert.equal(draw(),true);
});

test('[L7] drugi adres renderera nie tworzy drugiej instancji z własnymi nasłuchami',async()=>{
 await import('../public/world-editor-renderer.mjs');
 const first=globalThis.DBIEditorTerrain;
 await import('../public/world-editor-renderer.mjs?druga');
 assert.equal(globalThis.DBIEditorTerrain,first);
});
