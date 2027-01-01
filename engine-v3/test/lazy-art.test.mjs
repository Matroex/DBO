import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {createWorldForms} from '../public/world-forms.mjs';

const images=[];
globalThis.Image=class{
 constructor(){this.listeners=[];this.all=[];images.push(this);}
 addEventListener(type,fn){this.all.push([type,fn]);if(type==='load')this.listeners.push(fn);}
 emit(type){for(const [on,fn] of this.all)if(on===type)fn();}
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

test('[L7] podgląd mapy z terenem nie jest gotowy przed atlasami i odrysowuje się po ostatnim',async t=>{
 // Moduły edytora importują się ścieżkami z serwera (/world-visual.mjs).
 // Serwer podaje ten adres z src/client: to tylko rozwiązanie importu, test nie czyta tekstu modułu.
 const served={'/world-visual.mjs':'../src/client/world-visual.mjs'};
 const hooks=registerHooks({resolve:(specifier,context,next)=>next(served[specifier]?import.meta.resolve(served[specifier]):specifier,context)});
 const ctx=new Proxy({},{get:(target,key)=>target[key]??(()=>ctx),set:(target,key,value)=>{target[key]=value;return true;}});
 const canvas=()=>({getContext:()=>ctx,isConnected:true});
 globalThis.document={createElement:canvas};
 t.after(()=>{hooks.deregister();delete globalThis.document;});
 // Świeża kopia renderera: atlasy z pierwszego testu są już częściowo doczytane.
 delete globalThis.DBIEditorTerrain;
 const before=images.length;
 await import('../public/world-editor-renderer.mjs?podglad');
 const own=images.slice(before);
 const {renderMapPreview}=await import('../public/world-editor-canvas.mjs');
 const map={sizeX:10,sizeY:10,terrain:{version:1,tiles:Array(100).fill(0)}},target=canvas();
 let done=0,redraw=0;
 const draw=()=>renderMapPreview(target,map,{redraw:()=>{redraw++;draw();},done:()=>done++});
 draw();
 const atlasImages=atlases.map(name=>own.find(image=>image.src?.endsWith('/'+name)));
 for(const image of atlasImages.slice(0,-1))image.emit('load');
 assert.equal(done,0);
 atlasImages.at(-1).emit('load');
 assert.equal(done,1);
 assert.ok(redraw>0);
});
