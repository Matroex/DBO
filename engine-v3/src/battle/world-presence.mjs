import {sessionHash} from '../auth/credentials.mjs';
export const PRESENCE_TTL_SECONDS=15;
export const PRESENCE_RADIUS=640;
const reply=(status,body)=>({status,body});
// Lista „Gracze na polu”: wszystkie postacie na tym samym polu (32 px), także offline i z tego samego konta (offline stoi tam, gdzie go zostawiono).
// Przy każdej: cooldown (sekundy do kolejnego ataku na tę postać: 1 h, a 5 min po remisie i w wojnie gildii) i flaga wojny z jej gildią.
export async function tileRegistry(c,{accountId,self}){
 const {rows:registry}=await c.query(`SELECT h.id,h.name,h.level,(SELECT sha256 FROM character_avatars WHERE character_id=h.id) AS avatar,(h.account_id=$1) AS own,
   COALESCE(p.seen_at>clock_timestamp()-($5::int*interval '1 second'),false) AS online,war.at_war AS war,
   CASE WHEN last.age IS NULL THEN 0 ELSE GREATEST(0,ceil((CASE WHEN last.outcome='draw' OR war.at_war THEN 300 ELSE 3600 END)-last.age))::int END AS cooldown
   FROM character_places l JOIN characters h ON h.id=l.character_id LEFT JOIN character_world_presence p ON p.character_id=h.id
   LEFT JOIN guild_members tm ON tm.character_id=h.id
   LEFT JOIN guild_members om ON om.character_id=$6
   LEFT JOIN LATERAL (SELECT EXISTS(SELECT 1 FROM guild_wars w WHERE w.status='active' AND w.ends_at>clock_timestamp() AND om.guild_id IS NOT NULL AND tm.guild_id IS NOT NULL AND om.guild_id<>tm.guild_id
     AND LEAST(w.guild_a,w.guild_b)=LEAST(om.guild_id,tm.guild_id) AND GREATEST(w.guild_a,w.guild_b)=GREATEST(om.guild_id,tm.guild_id)) AS at_war) war ON true
   LEFT JOIN LATERAL (SELECT f.outcome,extract(epoch FROM clock_timestamp()-f.created_at)::float AS age FROM pvp_map_fights f WHERE f.attacker_id=$6 AND f.defender_id=h.id ORDER BY f.created_at DESC LIMIT 1) last ON true
   WHERE l.map_id=$2 AND floor(l.position_x/32)=floor($3::double precision/32) AND floor(l.position_y/32)=floor($4::double precision/32) AND h.id<>$6 AND h.deleted_at IS NULL AND (l.map_id<>'kwatera' OR tm.guild_id=om.guild_id)
   ORDER BY COALESCE(p.seen_at>clock_timestamp()-($5::int*interval '1 second'),false) DESC,h.name LIMIT 50`,[accountId,self.map_id,self.position_x,self.position_y,PRESENCE_TTL_SECONDS,self.id]);
 const {rows:[mine]}=await c.query('SELECT instant_fights FROM characters WHERE id=$1',[self.id]);
 return {registry,instantFights:Boolean(mine?.instant_fights)};
}
export function worldPresenceHandler(auth,pool){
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
  const c=await pool.connect();
  try{
   await c.query('BEGIN');
   const {rows:[self]}=await c.query(`SELECT h.id,l.map_id,l.position_x,l.position_y
    FROM characters h JOIN character_world_location l ON l.character_id=h.id
    WHERE h.id=$1 AND h.account_id=$2`,[m[1],account.id]);
   if(!self){await c.query('ROLLBACK');return reply(404,{error:'not_found'});}
   const {rows:[session]}=await c.query('SELECT token_hash FROM sessions WHERE token_hash=$1 AND account_id=$2 AND expires_at>now() FOR KEY SHARE',[sessionHash(token),account.id]);
   if(!session){await c.query('ROLLBACK');return reply(401,{error:'unauthorized'});}
   await c.query(`INSERT INTO character_world_presence(account_id,character_id,token_hash)
    VALUES($1,$2,$3) ON CONFLICT(account_id) DO UPDATE SET character_id=excluded.character_id,token_hash=excluded.token_hash,seen_at=clock_timestamp()
    WHERE character_world_presence.character_id<>excluded.character_id OR character_world_presence.token_hash<>excluded.token_hash OR character_world_presence.seen_at<clock_timestamp()-interval '1 second'`,[account.id,self.id,session.token_hash]);
   const {rows:peers}=await c.query(`SELECT h.id,h.name,h.level,h.race_id AS "raceId",l.position_x AS x,l.position_y AS y,title.name AS title,title.color AS "titleColor",EXISTS(SELECT 1 FROM account_roles gr WHERE gr.account_id=h.account_id AND gr.role IN ('gm','admin')) AS gm
    FROM character_world_presence p JOIN sessions s ON s.token_hash=p.token_hash AND s.account_id=p.account_id
    JOIN characters h ON h.id=p.character_id AND h.account_id=p.account_id
    JOIN character_world_location l ON l.character_id=h.id
    LEFT JOIN LATERAL (SELECT d.data->>'name' AS name,d.data->>'titleColor' AS color FROM character_titles t JOIN content_revisions r ON r.status='published' JOIN content_definitions d ON d.revision_id=r.id AND d.kind='item' AND d.definition_id=t.title_id WHERE t.character_id=h.id AND t.active) title ON true
    WHERE p.account_id<>$1 AND p.seen_at>clock_timestamp()-($5::int*interval '1 second') AND s.expires_at>now()
    AND l.map_id=$2 AND (l.map_id<>'kwatera' OR EXISTS(SELECT 1 FROM guild_members a JOIN guild_members b ON b.guild_id=a.guild_id WHERE a.character_id=h.id AND b.character_id=$7)) AND l.position_x BETWEEN $3::double precision-$6 AND $3::double precision+$6 AND l.position_y BETWEEN $4::double precision-$6 AND $4::double precision+$6
    AND (l.position_x-$3::double precision)^2+(l.position_y-$4::double precision)^2<=$6::double precision^2
    ORDER BY (l.position_x-$3::double precision)^2+(l.position_y-$4::double precision)^2,h.id LIMIT 50`,[account.id,self.map_id,self.position_x,self.position_y,PRESENCE_TTL_SECONDS,PRESENCE_RADIUS,self.id]);
   const {registry,instantFights}=await tileRegistry(c,{accountId:account.id,self});
   await c.query('COMMIT');return reply(200,{mapId:self.map_id,peers,registry,instantFights});
  }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 };
}
