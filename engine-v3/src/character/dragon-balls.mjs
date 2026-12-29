// Smocze kule: 7 kul wspólnych dla całej gry, walki o nie, życzenia i miniaturowe kule.
import {loadMapNames} from '../battle/world-map-names.mjs';
import {randomInt} from 'node:crypto';
import {travelOrder,legacyTravelRules,validateTravelRules} from '../content/travel-rules.mjs';
import {validateWorldStep} from '../battle/world-movement.mjs';
import {resolveRecordedDuel} from '../battle/duel-service.mjs';
import {battleParticipants,battleAction} from '../battle/battle-report.mjs';
import {settleSpiritJob} from './spirit-session.mjs';
import {deliverMail} from './mail.mjs';
import {isBuiltInMap} from './built-in-maps.mjs';
import {consumeQuestItem} from '../content/quest-service.mjs';

export const ballIdPrefix='dragon-ball-';
export const miniItemId='miniaturowe-smocze-kule';
export const dragonRules=Object.freeze({balls:7,dormantHours:168,attackCooldownSeconds:3600,pickupRange:42,tile:32});
const attrs={strength:'siłę',speed:'szybkość',endurance:'wytrzymałość',intelligence:'inteligencję',ki:'KI'};
const attrWishes=value=>Object.fromEntries(Object.entries(attrs).map(([key,name])=>[key,{label:'Większą '+name+'!',stat:key,value}]));
// Wartości liczone z poziomu postaci w chwili życzenia.
export const realWishes=Object.freeze({
 ...attrWishes(l=>l*l+2*l),
 maxHp:{label:'Większe HP!',stat:'wishMaxHp',value:l=>2*l},
 maxKi:{label:'Większą pulę KI!',stat:'wishMaxKi',value:l=>3*l},
 training:{label:'Większą bazową wartość treningu!',stat:'wishTrainingBase',value:()=>10},
 technique:{label:'Większy bazowy atak technik!',stat:'techniqueAttack',value:()=>50},
 upgrade:{label:'Większą szansę na ulepszenie!',stat:'upgradeChancePct',value:()=>1,unit:'%'},
 drop:{label:'Większą szansę na drop!',stat:'wishDropPct',value:()=>10,unit:'%'}
});
export const miniWishes=Object.freeze({
 ...attrWishes(l=>2*l),
 maxHp:{label:'Większe HP!',stat:'wishMaxHp',value:l=>l},
 maxKi:{label:'Większą pulę KI!',stat:'wishMaxKi',value:l=>l+50}
});

// Miniaturowe kule to zwykły przedmiot w plecaku.
const miniCount=async(c,characterId)=>Number((await c.query('SELECT COALESCE(sum(quantity),0)::text AS n FROM inventory_items WHERE character_id=$1 AND definition_id=$2 AND bag_slot IS NOT NULL',[characterId,miniItemId])).rows[0].n);
const lockBalls=c=>c.query('SELECT pg_advisory_xact_lock(21472152)');
const describeWish=(wish,amount)=>wish.label+' +'+amount+(wish.unit??'');
const addStat=(c,characterId,stat,amount)=>c.query('INSERT INTO character_stats(character_id,stat_id,value) VALUES($1,$2,$3) ON CONFLICT(character_id,stat_id) DO UPDATE SET value=character_stats.value+$3',[characterId,stat,amount]);

// Losowe pole na ziemi, do którego da się dojść z punktu startowego mapy (32 px jak w grze).
export function reachableTiles(map,size=dragonRules.tile){
 const geometry=map?.geometry,spawn=map?.spawn;
 if(!geometry||geometry.complete!==true||!Number.isFinite(spawn?.x)||!Number.isFinite(spawn?.y))return [];
 const centre=(x,y)=>({x:x*size+size/2,y:y*size+size/2});
 const step=(from,to)=>{try{validateWorldStep(geometry,from,to,size*2);return true;}catch{return false;}};
 const start=[Math.floor(spawn.x/size),Math.floor(spawn.y/size)];
 if(!step(spawn,centre(...start)))return [];
 const seen=new Set([start.join()]),queue=[start],tiles=[];
 for(let i=0;i<queue.length&&queue.length<20000;i++){
  const [x,y]=queue[i],from=centre(x,y);tiles.push(from);
  for(const [nx,ny] of [[x+1,y],[x-1,y],[x,y+1],[x,y-1]]){
   const key=nx+','+ny;
   if(!seen.has(key)&&step(from,centre(nx,ny))){seen.add(key);queue.push([nx,ny]);}
  }
 }
 return tiles;
}

export class DragonBallService{
 constructor(pool,{loadMaps,loadMap,random=max=>randomInt(0,max)}={}){Object.assign(this,{pool,loadMaps,loadMap,random});}

 // Mapy, do których gracz może podróżować: bez „wyłączonych” w zasadach podróży i bez planet podboju.
 async allowedMaps(c){
  const {rows:[row]}=await c.query("SELECT d.data FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE r.status='published' AND d.kind='combat_rules' AND d.definition_id='travel'");
  const maps=await this.loadMaps(c);
  return travelOrder(validateTravelRules(row?.data??legacyTravelRules()),maps.map(m=>m.id)).map(r=>r.mapId).filter(id=>!isBuiltInMap(id));
 }

 async lostBalls(c){
  const {rows:[state]}=await c.query('SELECT dormant_until>clock_timestamp() AS dormant FROM dragon_ball_state');
  if(state?.dormant)return [];
  const {rows}=await c.query('SELECT b.star,b.map_id,b.holder_id,h.deleted_at IS NOT NULL AS gone FROM dragon_balls b LEFT JOIN characters h ON h.id=b.holder_id ORDER BY b.star');
  const known=await loadMapNames(c,this.loadMap,rows.filter(b=>!b.gone&&!b.holder_id&&b.map_id).map(b=>b.map_id));
  return rows.filter(b=>b.gone||!b.holder_id&&(!b.map_id||!known.has(b.map_id))).map(b=>b.star);
 }

 async needsPlacing(c){
  return Boolean(this.loadMaps)&&(await this.lostBalls(c)).length>0;
 }

 // Układa na mapach kule, które nie mają posiadacza ani miejsca (start, po odnowieniu, po usunięciu postaci).
 // Wywoływane przy odczycie, więc nie potrzebuje osobnego zegara w serwerze.
 async ensure(c){
  // Zwykle nie ma czego układać, więc blokadę (wspólną dla wszystkich graczy) bierzemy dopiero, gdy któraś kula czeka.
  if(!await this.needsPlacing(c))return;
  await lockBalls(c);
  const lost=await this.lostBalls(c);
  if(!lost.length)return;
  const maps=await this.allowedMaps(c),cache=new Map();
  for(const star of lost){
   const candidates=[...maps];
   while(candidates.length){
    const [mapId]=candidates.splice(this.random(candidates.length),1);
    if(!cache.has(mapId))cache.set(mapId,reachableTiles(await this.loadMap(c,mapId)));
    const tiles=cache.get(mapId);
    if(!tiles.length)continue;
    const spot=tiles[this.random(tiles.length)];
    await c.query('UPDATE dragon_balls SET holder_id=NULL,map_id=$2,x=$3,y=$4 WHERE star=$1',[star,mapId,spot.x,spot.y]);
    break;
   }
  }
 }

 // Kule leżące na mapie postaci, w tym samym kształcie co przedmioty misji do podniesienia.
 async pickups(c,{characterId,revisionId}){
  await this.ensure(c);
  return this.lying(c,{characterId,revisionId});
 }
 async lying(c,{characterId,revisionId}){
  const {rows}=await c.query(`SELECT b.star,b.map_id,b.x,b.y,d.data AS item FROM dragon_balls b
   JOIN character_world_location l ON l.character_id=$1 AND l.map_id=b.map_id
   LEFT JOIN content_definitions d ON d.revision_id=$2 AND d.kind='item' AND d.definition_id='smocza-kula-'||b.star
   WHERE b.holder_id IS NULL ORDER BY b.star`,[characterId,revisionId]);
  return rows.map(r=>({id:ballIdPrefix+r.star,mapId:r.map_id,itemId:'smocza-kula-'+r.star,name:r.item?.name??'Smocza Kula '+r.star,x:r.x,y:r.y,amount:1,image:r.item?.image??'assets/items/smocza-kula-'+r.star+'.png'}));
 }

 // Kula nie trafia do ekwipunku: zapisujemy tylko posiadacza.
 async collect(c,{characterId,pickupId}){
  await lockBalls(c);
  const star=Number(pickupId.slice(ballIdPrefix.length));
  const {rows:[ball]}=await c.query('SELECT b.x,b.y,b.map_id=l.map_id AS here,l.position_x,l.position_y FROM dragon_balls b JOIN character_world_location l ON l.character_id=$2 WHERE b.star=$1 AND b.holder_id IS NULL AND b.map_id IS NOT NULL',[Number.isInteger(star)?star:0,characterId]);
  if(!ball)throw Error('pickup_missing');
  if(!ball.here||ball.position_x==null||Math.hypot(Number(ball.position_x)-ball.x,Number(ball.position_y)-ball.y)>dragonRules.pickupRange)throw Error('pickup_out_of_range');
  await c.query('UPDATE dragon_balls SET holder_id=$2,map_id=NULL,x=NULL,y=NULL WHERE star=$1',[star,characterId]);
  return {pickupId,itemId:'smocza-kula-'+star,amount:1};
 }

 async transaction(work){
  const c=await this.pool.connect();
  try{await c.query('BEGIN');const result=await work(c);await c.query('COMMIT');return result;}
  catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 }
 async own(c,accountId,id,lock=false){
  const {rows:[hero]}=await c.query('SELECT id,name,level FROM characters WHERE id=$1 AND account_id=$2 AND deleted_at IS NULL'+(lock?' FOR UPDATE':''),[id,accountId]);
  if(!hero)throw Error('not_found');
  return hero;
 }

 async view(accountId,characterId){
  return this.transaction(async c=>{
   const hero=await this.own(c,accountId,characterId);
   await this.ensure(c);
   const {rows:balls}=await c.query('SELECT b.star,b.holder_id,h.name AS holder FROM dragon_balls b LEFT JOIN characters h ON h.id=b.holder_id ORDER BY b.star');
   const {rows:[state]}=await c.query('SELECT GREATEST(0,CEIL(EXTRACT(EPOCH FROM dormant_until-clock_timestamp())))::int AS seconds FROM dragon_ball_state');
   const {rows:[attack]}=await c.query('SELECT GREATEST(0,CEIL($2-EXTRACT(EPOCH FROM clock_timestamp()-attacked_at)))::int AS seconds FROM dragon_ball_attacks WHERE attacker_id=$1',[characterId,dragonRules.attackCooldownSeconds]);
   const {rows:history}=await c.query('SELECT character_name AS name,wish,created_at AS at FROM dragon_wishes ORDER BY id DESC LIMIT 100');
   const quantity=await miniCount(c,characterId);
   const list=wishes=>Object.entries(wishes).map(([key,w])=>({key,label:w.label,amount:w.value(hero.level),unit:w.unit??''}));
   return {balls:balls.map(b=>({star:b.star,holder:b.holder,mine:b.holder_id===hero.id})),
    dormantSeconds:state?.seconds??0,cooldownSeconds:attack?.seconds??0,history,
    canWish:balls.every(b=>b.holder_id===hero.id),wishes:list(realWishes),
    mini:{quantity,sets:Math.floor(quantity/dragonRules.balls),wishes:list(miniWishes)}};
  });
 }

 async attack(accountId,characterId,star){
  if(!Number.isInteger(star)||star<1||star>dragonRules.balls)throw Error('invalid_request');
  return this.transaction(async c=>{
   await c.query('SELECT pg_advisory_xact_lock_shared(21472040)');
   await this.own(c,accountId,characterId);
   const {rows:[seen]}=await c.query('SELECT holder_id FROM dragon_balls WHERE star=$1',[star]);
   const holder=seen?.holder_id;
   if(!holder)throw Error('ball_not_held');
   if(holder===characterId)throw Error('ball_own');
   const locked=await c.query('SELECT id FROM characters WHERE id=ANY($1::uuid[]) AND deleted_at IS NULL ORDER BY id FOR UPDATE',[[characterId,holder]]);
   if(locked.rowCount!==2)throw Error('ball_not_held');
   await lockBalls(c);
   const {rows:[ball]}=await c.query('SELECT holder_id FROM dragon_balls WHERE star=$1',[star]);
   if(ball.holder_id!==holder)throw Error('ball_moved');
   const {rows:[last]}=await c.query('SELECT extract(epoch FROM clock_timestamp()-attacked_at)::float AS age FROM dragon_ball_attacks WHERE attacker_id=$1',[characterId]);
   if(last&&last.age<dragonRules.attackCooldownSeconds){const e=Error('attack_cooldown');e.retryAfter=Math.ceil(dragonRules.attackCooldownSeconds-last.age);throw e;}
   const {rows:[revision]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
   if(!revision)throw Error('missing_content');
   if((await c.query('SELECT fishing_active($1) AS busy',[holder])).rows[0]?.busy)throw Error('fishing_target');
   for(const row of locked.rows)await settleSpiritJob(c,row.id);
   const battle=await resolveRecordedDuel(c,{characterId,revisionId:revision.id,mode:'pvp',enemyCharacterId:holder,reportLabel:'Walka o Smoczą Kulę',skipReport:true});
   await c.query('INSERT INTO dragon_ball_attacks(attacker_id,attacked_at) VALUES($1,clock_timestamp()) ON CONFLICT(attacker_id) DO UPDATE SET attacked_at=excluded.attacked_at',[characterId]);
   const won=battle.outcome==='win';
   if(won)await c.query('UPDATE dragon_balls SET holder_id=$2 WHERE star=$1',[star,characterId]);
   const participants=await battleParticipants(c,{characterId,enemyCharacterId:holder});
   const {rows:[me]}=await c.query('SELECT name FROM characters WHERE id=$1',[characterId]);
   await deliverMail(c,{recipientId:holder,senderLabel:'Raport',kind:'report',subject:(me.name+(won?' odebrał(a) Ci Smoczą Kulę '+star+'!':' nie zdołał(a) odebrać Ci Smoczej Kuli '+star+'.')).slice(0,200),body:'Kliknij raport, aby zobaczyć przebieg walki.',action:battleAction(battle.battleId,participants,{role:'defender',result:{win:'loss',loss:'win',draw:'draw'}[battle.outcome]})});
   await deliverMail(c,{recipientId:characterId,senderLabel:'Raport',kind:'report',subject:('Walka o Smoczą Kulę '+star+': '+{win:'wygrana',loss:'porażka',draw:'remis'}[battle.outcome]).slice(0,200),body:'Kliknij raport, aby zobaczyć przebieg walki.',action:battleAction(battle.battleId,participants,{role:'attacker',result:battle.outcome})});
   return {...battle,star,won,cooldownSeconds:dragonRules.attackCooldownSeconds};
  });
 }

 // 7 kul u jednej postaci: bonus na zawsze, kule tracą moc na 168 godzin.
 async wish(accountId,characterId,key){
  if(!Object.hasOwn(realWishes,key))throw Error('invalid_request');
  return this.transaction(async c=>{
   const hero=await this.own(c,accountId,characterId,true);
   await lockBalls(c);
   const held=await c.query('SELECT 1 FROM dragon_balls WHERE holder_id=$1',[characterId]);
   if(held.rowCount!==dragonRules.balls)throw Error('balls_missing');
   const wish=realWishes[key],amount=wish.value(hero.level),text=describeWish(wish,amount);
   await addStat(c,characterId,wish.stat,amount);
   await c.query('INSERT INTO dragon_wishes(character_id,character_name,wish) VALUES($1,$2,$3)',[characterId,hero.name,text]);
   await c.query('UPDATE dragon_balls SET holder_id=NULL,map_id=NULL,x=NULL,y=NULL');
   await c.query("UPDATE dragon_ball_state SET dormant_until=clock_timestamp()+($1::int*interval '1 hour')",[dragonRules.dormantHours]);
   return {wish:text};
  });
 }

 async miniWish(accountId,characterId,key,sets){
  if(!Object.hasOwn(miniWishes,key)||!Number.isSafeInteger(sets)||sets<1||sets>1000000)throw Error('invalid_request');
  return this.transaction(async c=>{
   const hero=await this.own(c,accountId,characterId,true);
   const needed=sets*dragonRules.balls;
   if(await miniCount(c,characterId)<needed)throw Error('balls_missing');
   await consumeQuestItem(c,characterId,miniItemId,needed);
   const wish=miniWishes[key],amount=wish.value(hero.level)*sets;
   await addStat(c,characterId,wish.stat,amount);
   return {wish:describeWish(wish,amount)};
  });
 }
}

const route=/^\/api\/v1\/characters\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/dragon-balls$/i;
export function dragonBallHandler(auth,service){
 return async(req,path)=>{
  const match=route.exec(path);if(!match)return null;
  if(!['GET','POST'].includes(req.method))return {status:405,headers:{Allow:'GET, POST'},body:{error:'method_not_allowed'}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;
  if(!account)return {status:401,body:{error:'unauthorized'}};
  const id=match[1].toLowerCase();
  try{
   if(req.method==='GET')return {status:200,body:await service.view(account.id,id)};
   let raw='',input;
   for await(const chunk of req){raw+=chunk;if(raw.length>1000)throw Error('invalid_request');}
   try{input=JSON.parse(raw);}catch{throw Error('invalid_request');}
   if(input?.action==='attack')return {status:200,body:await service.attack(account.id,id,input.star)};
   if(input?.action==='wish')return {status:200,body:await service.wish(account.id,id,input.wish)};
   if(input?.action==='mini_wish')return {status:200,body:await service.miniWish(account.id,id,input.wish,input.sets)};
   throw Error('invalid_request');
  }catch(e){
   if(e.message==='attack_cooldown')return {status:409,body:{error:e.message,retryAfter:e.retryAfter}};
   if(e.message==='not_found')return {status:404,body:{error:'not_found'}};
   if(e.message==='invalid_request')return {status:400,body:{error:e.message}};
   if(['ball_not_held','ball_own','ball_moved','balls_missing'].includes(e.message))return {status:409,body:{error:e.message}};
   console.error('dragon_balls_failed',e);
   return {status:500,body:{error:'internal_error'}};
  }
 };
}
