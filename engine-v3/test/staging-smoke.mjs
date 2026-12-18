import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';

const base=process.argv[2]??'http://127.0.0.1:3000';
const suffix=randomBytes(6).toString('hex');
const password=randomBytes(18).toString('base64url');
async function request(path,{body,token,status=200}={}){
 const headers=token?{Authorization:'Bearer '+token}:{};
 if(body)headers['Content-Type']='application/json';
 const response=await fetch(new URL(path,base),{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined});
 assert.equal(response.status,status,path);
 return response.json();
}
const player=async(index,raceId)=>{
 const login='smoke_'+suffix+'_'+index;
 const credentials={login,password,acceptTerms:true};
 await request('/api/v1/auth/register',{body:credentials,status:201});
 const {token}=await request('/api/v1/auth/login',{body:credentials});
 const {id}=await request('/api/v1/characters',{token,body:{name:'Smoke '+suffix+' '+index,raceId},status:201});
 return {token,id};
};
await request('/api/v1/ready');
const runtime=await request('/api/v1/runtime');
assert.equal(runtime.databaseReady,true);
assert.equal(runtime.mode,'lab');
for(const name of ['accounts','characters','daily','knowledge','worldMap','worldPosition','worldBattle','worldPresence','quests','contentStudio','worldEditor'])assert.equal(runtime.modules[name],'enabled',name);
const home=await fetch(new URL('/',base),{redirect:'manual'});
assert.equal(home.status,302);assert.equal(home.headers.get('location'),'/play');
const [first,second]=await Promise.all([player(1,'saiyan'),player(2,'ziemianin')]);
const path=player=>'/api/v1/characters/'+player.id+'/inventory';
await request('/api/v1/knowledge',{status:401});
const knowledge=await request('/api/v1/knowledge?kind=race',{token:first.token});
assert.equal(knowledge.page,1);
assert.ok(knowledge.entries.some(r=>r.id==='saiyan'&&r.creationEnabled===true));
assert.ok(knowledge.entries.some(r=>r.id==='majin'&&r.creationEnabled===false));
const otherKnowledge=await request('/api/v1/knowledge?kind=race',{token:second.token});
assert.deepEqual(otherKnowledge,knowledge);
await request('/api/v1/knowledge?kind=quest',{token:first.token,status:400});
await Promise.all([
 request(path(first),{token:first.token}),
 request(path(second),{token:second.token}),
 request(path(first),{token:second.token,status:404}),
 request(path(second),{token:first.token,status:404})
]);
const crafting=await request('/api/v1/characters/'+first.id+'/crafting',{token:first.token});
assert.equal(crafting.recipes.length,5);
assert.equal((await fetch(new URL('/smith',base))).status,200);

// Character services are available in the normal runtime, independent of world lab.
for(const suffix of ['/training','/spirit','/combat-layout/story','/combat-layout/pvp','/world-battle']){
 const firstPath='/api/v1/characters/'+first.id+suffix;
 await request(firstPath,{token:first.token});
 await request(firstPath,{token:second.token,status:404});
}

for(const path of ['/play','/play.mjs','/play.css','/player-api.mjs']){
 const response=await fetch(new URL(path,base));assert.equal(response.status,200,path);assert.equal(response.headers.get('x-content-type-options'),'nosniff');await response.text();
}

// The local Docker profile includes the GM pages, but player accounts cannot use their APIs.
for(const path of ['/content-studio','/world-editor-lab']){
 const response=await fetch(new URL(path,base));assert.equal(response.status,200,path);
 assert.match(response.headers.get('content-type')??'',/text\/html/);
}
for(const path of ['/api/v1/gm/world-editor','/api/v1/gm/content-studio']){
 await request(path,{status:401});
 await request(path,{token:first.token,status:403});
}

// Presence is tied to an authenticated session and authoritative map position.
const presencePath=p=>'/api/v1/characters/'+p.id+'/world-presence';
await request(presencePath(first),{body:{},status:401});
await request(presencePath(first),{token:second.token,body:{},status:404});
await request(presencePath(first),{token:first.token,body:{x:1,y:2},status:400});
assert.equal((await request(presencePath(first),{token:first.token,body:{}})).peers.length,0);
const nearby=await request(presencePath(second),{token:second.token,body:{}});
assert.ok(nearby.peers.some(p=>p.id===first.id&&p.x===720&&p.y===550.4));
await request('/api/v1/auth/logout',{token:first.token,body:{}});
// Serwer czyta graczy na mapie najwyżej co 500 ms.
await new Promise(resolve=>setTimeout(resolve,600));
assert.ok(!(await request(presencePath(second),{token:second.token,body:{}})).peers.some(p=>p.id===first.id));
