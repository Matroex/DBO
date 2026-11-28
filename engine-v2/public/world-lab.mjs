import {createWorldSession} from '/world-lab/session.mjs';
import {createWorldUiAdapter} from '/world-lab/adapter.mjs';
let position={mapId:'forest',x:100,y:100},battle=null,sequence=0;
const api={
 position:async()=>({position}),status:async()=>({battle}),
 move:async(_id,x,y)=>({position:position={...position,x,y}}),
 portal:async()=>({position:position={mapId:position.mapId==='forest'?'town':'forest',x:100,y:100}}),
 start:async()=>({battle:battle={id:String(++sequence),status:'running',kills:0,pendingLoot:[]}}),
 settle:async()=>({battle:battle={...battle,kills:battle.kills+1}}),
 stop:async()=>({battle:battle={...battle,status:'finished',outcome:'stopped',pendingLoot:[{definitionId:'demo',quantity:1}]}}),
 claim:async()=>{battle={...battle,lootClaimed:true,pendingLoot:[]};return {items:[],soldGold:'0'};}
};
const el=id=>document.getElementById(id);
const ui=createWorldUiAdapter(createWorldSession(api,'demo'),{render(v){
 el('state').textContent=JSON.stringify(v.state,null,2);
 for(const [id,enabled] of Object.entries({recover:!v.busy,move:v.canMove,portal:v.canMove,start:v.canStart,tick:v.canStop,stop:v.canStop,claim:v.canClaim}))el(id).disabled=!enabled;
},onError:e=>{el('error').textContent=e.message;}});
const actions={recover:()=>ui.recover(),move:()=>ui.move(ui.view().state.position.x+10,ui.view().state.position.y),portal:()=>ui.portal('demo'),start:()=>ui.start('demo'),tick:()=>ui.tick(),stop:()=>ui.stop(),claim:()=>ui.claim([])};
for(const [id,action] of Object.entries(actions))el(id).addEventListener('click',()=>{el('error').textContent='';void action();});
void ui.recover();
