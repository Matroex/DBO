import {test} from 'node:test';
import assert from 'node:assert/strict';
import {storageRefresh,bagReloader,deferredRefresh} from '../src/client/inventory-view.mjs';

test('magazyn odświeża tylko to, co zmienia akcja',()=>{
 assert.equal(storageRefresh('move',{from:'warehouse',to:'warehouse'}),'none');
 assert.equal(storageRefresh('move',{from:'bag',to:'warehouse'}),'inventory');
 assert.equal(storageRefresh('move',{from:'warehouse',to:'bag'}),'inventory');
 assert.equal(storageRefresh('unlock',{price:5}),'full');
 assert.equal(storageRefresh('capsule',{price:5}),'full');
 assert.equal(storageRefresh('upgrade',{price:5,level:0}),'full');
 // Brak akcji to ścieżka błędu: wtedy odświeżamy całą grę.
 assert.equal(storageRefresh(),'full');
 assert.equal(storageRefresh('move'),'full');
});

function setup(){
 // Serwer liczy możliwość oddania misji z plecaka.
 const server={bag:0,asked:[]},state={character:'hero',version:0,view:{},world:{available:true}},applied=[];
 const api={
  inventory:async()=>({count:server.bag}),
  questCatalog:async()=>{server.asked.push('catalog');return {catalog:[{id:'forest-bulma',requirementReady:server.bag>=7}]};}};
 const reload=bagReloader({api,current:()=>({...state}),apply:(inventory,catalog)=>applied.push({inventory,catalog})});
 return {server,state,applied,reload};
}

test('po przeniesieniu między magazynem a plecakiem katalog misji odpowiada nowemu plecakowi',async()=>{
 const {server,applied,reload}=setup();
 server.bag=7;await reload();
 assert.equal(applied[0].inventory.count,7);
 assert.equal(applied[0].catalog[0].requirementReady,true);
 server.bag=0;await reload();
 assert.equal(applied[1].catalog[0].requirementReady,false);
});

test('bez świata nie pytamy o katalog, a spóźniona odpowiedź przepada',async()=>{
 const {server,state,applied,reload}=setup();
 state.world={available:false};await reload();
 assert.deepEqual(server.asked,[]);
 assert.equal(applied[0].catalog,null);
 const late=reload();state.version++;await late;
 const older=reload(),newer=reload();await Promise.all([older,newer]);
 assert.equal(applied.length,2);
});

test('przy otwartym oknie pełne odświeżenie czeka i idzie raz po zamknięciu',()=>{
 let open=true,refreshed=0;
 const follow=deferredRefresh({covered:()=>open,refresh:async()=>{refreshed++;}});
 follow.request();follow.request();follow.request();
 assert.equal(refreshed,0);
 open=false;follow.flush();
 assert.equal(refreshed,1);
 // Kolejne zamknięcie bez zmian niczego nie pobiera.
 follow.flush();
 assert.equal(refreshed,1);
});

test('odpowiedź po zamknięciu okna odświeża od razu',()=>{
 let refreshed=0;
 const follow=deferredRefresh({covered:()=>false,refresh:async()=>{refreshed++;}});
 follow.flush();
 assert.equal(refreshed,0);
 follow.request();
 assert.equal(refreshed,1);
});
