import {sessionHash} from '../auth/credentials.mjs';
import {bossCooldowns} from './world-boss.mjs';
import {devilFormSql} from '../character/staff-titles.mjs';
export const PRESENCE_TTL_SECONDS=15;
export const PRESENCE_RADIUS=640;
// Jak stary może być własny wpis, zanim go odświeżymy; musi zostać wyraźnie poniżej TTL (klient pyta najrzadziej co 2,5 s).
export const PRESENCE_REFRESH_SECONDS=5;
const reply=(status,body)=>({status,body});
// Kto stoi na polu i na mapie jest takie samo dla wszystkich patrzących, więc przy dużej liczbie graczy czytamy to
// raz na chwilę, a nie przy każdym zapytaniu każdego gracza. cacheMs=0 (testy) czyta zawsze na świeżo.
export function sharedReads(cacheMs){
 const entries=new Map();
 return (key,load)=>{
  if(!cacheMs)return load();
  const now=Date.now(),old=entries.get(key);
  if(old&&now-old.at<cacheMs)return old.value;
  if(entries.size>2000)for(const [k,e] of entries)if(now-e.at>=cacheMs)entries.delete(k);
  const value=load();entries.set(key,{at:now,value});
  value.catch(()=>entries.delete(key));
  return value;
 };
}
const fresh=sharedReads(0);
const pair=(a,b)=>a<b?a+'|'+b:b+'|'+a;
// Patrzący jednym zapytaniem: postać, miejsce, gildia, żywa sesja i świeżość własnego wpisu. null = to nie jego postać.
export async function presenceViewer(c,{characterId,accountId,tokenHash=''}){
 const {rows:[viewer]}=await c.query(`SELECT h.id,h.instant_fights,${devilFormSql('h.id')} AS "devilForm",m.guild_id,l.map_id,l.position_x,l.position_y,s.token_hash IS NOT NULL AS session,
   EXISTS(SELECT 1 FROM character_world_presence p WHERE p.account_id=h.account_id AND p.character_id=h.id AND p.token_hash=s.token_hash
    AND p.seen_at>=clock_timestamp()-($4::int*interval '1 second')) AS fresh
  FROM characters h JOIN character_world_location l ON l.character_id=h.id LEFT JOIN guild_members m ON m.character_id=h.id
  LEFT JOIN sessions s ON s.token_hash=$3 AND s.account_id=h.account_id AND s.expires_at>now()
  WHERE h.id=$1 AND h.account_id=$2`,[characterId,accountId,tokenHash,PRESENCE_REFRESH_SECONDS]);
 return viewer??null;
}
// Lista „Gracze na polu”: wszystkie postacie na tym samym polu (32 px), także offline i z tego samego konta (offline stoi tam, gdzie go zostawiono).
// Przy każdej: cooldown (sekundy do kolejnego ataku na tę postać: 1 h, a 5 min po remisie i w wojnie gildii) i flaga wojny z jej gildią.
// self to wynik presenceViewer.
export async function tileRegistry(c,{accountId,self,shared=fresh}){
 const tileX=Math.floor(self.position_x/32),tileY=Math.floor(self.position_y/32),guildOnly=self.map_id==='kwatera'?self.guild_id??null:null;
 const standing=await shared('tile:'+[self.map_id,tileX,tileY,guildOnly].join(':'),async()=>(await c.query(`SELECT h.id,h.name,h.level,(SELECT sha256 FROM character_avatars WHERE character_id=h.id) AS avatar,h.account_id,tm.guild_id,
   COALESCE(p.seen_at>clock_timestamp()-($4::int*interval '1 second'),false) AS online
   FROM character_places l JOIN characters h ON h.id=l.character_id LEFT JOIN character_world_presence p ON p.character_id=h.id
   LEFT JOIN guild_members tm ON tm.character_id=h.id
   WHERE l.map_id=$1 AND floor(l.position_x/32)=$2 AND floor(l.position_y/32)=$3 AND h.deleted_at IS NULL AND (l.map_id<>'kwatera' OR tm.guild_id=$5::uuid)
   ORDER BY online DESC,h.name LIMIT 51`,[self.map_id,tileX,tileY,PRESENCE_TTL_SECONDS,guildOnly])).rows);
 const wars=self.guild_id?await shared('wars',async()=>new Set((await c.query("SELECT guild_a,guild_b FROM guild_wars WHERE status='active' AND ends_at>clock_timestamp()")).rows.map(w=>pair(w.guild_a,w.guild_b)))):null;
 const {rows:fights}=await c.query("SELECT DISTINCT ON (defender_id) defender_id,outcome,extract(epoch FROM clock_timestamp()-created_at)::float AS age FROM pvp_map_fights WHERE attacker_id=$1 AND created_at>now()-interval '1 hour' ORDER BY defender_id,created_at DESC",[self.id]);
 const last=new Map(fights.map(f=>[f.defender_id,f]));
 const registry=standing.filter(e=>e.id!==self.id).slice(0,50).map(e=>{
  const war=Boolean(wars&&e.guild_id&&e.guild_id!==self.guild_id&&wars.has(pair(self.guild_id,e.guild_id))),fight=last.get(e.id);
  return {id:e.id,name:e.name,level:e.level,avatar:e.avatar,own:e.account_id===accountId,online:e.online,war,
   cooldown:fight?Math.max(0,Math.ceil((fight.outcome==='draw'||war?300:3600)-fight.age)):0};
 });
 return {registry,instantFights:Boolean(self.instant_fights)};
}
// Postacie widoczne w grze na mapie (online), bez filtrów zależnych od patrzącego.
const onlineOnMap=async(c,mapId)=>(await c.query(`SELECT p.account_id,h.id,h.name,h.level,h.race_id AS "raceId",${devilFormSql('h.id')} AS "devilForm",l.position_x AS x,l.position_y AS y,title.name AS title,title.color AS "titleColor",EXISTS(SELECT 1 FROM account_roles gr WHERE gr.account_id=h.account_id AND gr.role IN ('gm','admin')) AS gm,m.guild_id
  FROM character_world_presence p JOIN sessions s ON s.token_hash=p.token_hash AND s.account_id=p.account_id
  JOIN characters h ON h.id=p.character_id AND h.account_id=p.account_id
  JOIN character_world_location l ON l.character_id=h.id
  LEFT JOIN guild_members m ON m.character_id=h.id
  LEFT JOIN LATERAL (SELECT d.data->>'name' AS name,d.data->>'titleColor' AS color FROM character_titles t JOIN content_revisions r ON r.status='published' JOIN content_definitions d ON d.revision_id=r.id AND d.kind='item' AND d.definition_id=t.title_id WHERE t.character_id=h.id AND t.active) title ON true
  WHERE p.seen_at>clock_timestamp()-($2::int*interval '1 second') AND s.expires_at>now() AND l.map_id=$1`,[mapId,PRESENCE_TTL_SECONDS])).rows;
export function nearbyPeers(online,{accountId,self,guildId}){
 const distance=p=>(p.x-self.position_x)**2+(p.y-self.position_y)**2;
 return online.filter(p=>p.account_id!==accountId&&distance(p)<=PRESENCE_RADIUS**2&&(self.map_id!=='kwatera'||guildId&&p.guild_id===guildId))
  .sort((a,b)=>distance(a)-distance(b)||(a.id<b.id?-1:1)).slice(0,50)
  .map(({account_id,guild_id,...peer})=>peer);
}
export function worldPresenceHandler(auth,pool,{cacheMs=0,worldBosses=null,groupBosses=null}={}){
 const shared=sharedReads(cacheMs);
 return async(req,path)=>{
  const m=/^\/api\/v1\/characters\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/world-presence$/i.exec(path);
  if(!m)return null;
  if(req.method!=='POST')return {...reply(405,{error:'method_not_allowed'}),headers:{Allow:'POST'}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;if(!account)return reply(401,{error:'unauthorized'});
  try{
   if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))throw Error();
   const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>128)throw Error();chunks.push(chunk);}
   const data=JSON.parse(Buffer.concat(chunks).toString('utf8'));if(!data||typeof data!=='object'||Array.isArray(data)||Object.keys(data).length)throw Error();
  }catch{return reply(400,{error:'invalid_request'});}
  // Poza transakcją gracza: odświeżenie bossa blokuje tylko jego wiersz.
  const bosses=worldBosses?await shared('bosses',worldBosses).catch(error=>{console.error('world_boss_failed',error.message);return [];}):[];
  const giants=groupBosses?await shared('groupBosses',groupBosses).catch(error=>{console.error('group_boss_failed',error.message);return [];}):[];
  // Bez transakcji i bez własnego połączenia: każde zapytanie bierze je z puli tylko na siebie, także gdy czekamy na wspólny odczyt.
  const tokenHash=sessionHash(token);
  const self=await presenceViewer(pool,{characterId:m[1],accountId:account.id,tokenHash});
  if(!self)return reply(404,{error:'not_found'});
  if(!self.session)return reply(401,{error:'unauthorized'});
  // Świeży wpis nie wymaga zapisu: każda blokada wiersza (także FOR KEY SHARE na sesji) to WAL i fsync.
  if(!self.fresh){
   // Jedna instrukcja: blokada trzyma sesję do końca zapisu, więc wylogowanie obok nie zerwie klucza obcego, tylko daje 401.
   const {rowCount}=await pool.query(`WITH live AS (SELECT token_hash FROM sessions WHERE token_hash=$3 AND account_id=$1 AND expires_at>now() FOR KEY SHARE)
    INSERT INTO character_world_presence(account_id,character_id,token_hash) SELECT $1::uuid,$2::uuid,token_hash FROM live
    ON CONFLICT(account_id) DO UPDATE SET character_id=excluded.character_id,token_hash=excluded.token_hash,seen_at=clock_timestamp()`,[account.id,self.id,tokenHash]);
   if(!rowCount)return reply(401,{error:'unauthorized'});
  }
  const {registry,instantFights}=await tileRegistry(pool,{accountId:account.id,self,shared});
  const online=await shared('map:'+self.map_id,()=>onlineOnMap(pool,self.map_id));
  const peers=nearbyPeers(online,{accountId:account.id,self,guildId:self.guild_id});
  const here=bosses.filter(b=>b.mapId===self.map_id),cooldowns=here.length?await bossCooldowns(pool,self.id):null;
  return reply(200,{mapId:self.map_id,devilForm:self.devilForm,peers,registry,instantFights,now:Date.now(),bosses:here.map(({mapId,...b})=>({...b,cooldownMs:cooldowns.get(b.id)??0})),groupBosses:giants.filter(b=>b.mapId===self.map_id).map(({mapId,...b})=>b)});
 };
}
