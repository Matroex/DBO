// Grafiki gildii wgrywane w Ustawieniach: logo (przy nazwie, w profilach i rankingu), tło nagłówka i grafika gildyjna w Centrum gildii.
// Wymagane rozmiary (PNG, bez przeplotu) są stałe, żeby wyglądały ostro w miejscach, gdzie są pokazywane:
//  logo 256×256 (pokazywane od 20 do 128 px), tło 1980×792 (nagłówek 1500×204 z „cover”), grafika 730×602 (panel ok. 490×290, ta sama proporcja co dotychczasowa 365×301 w 2× rozdzielczości).
import {sanitizeGamePng} from '../content/custom-assets.mjs';
export const guildArtSpecs=Object.freeze({
 logo:Object.freeze({width:256,height:256,label:'Logo gildii'}),
 background:Object.freeze({width:1980,height:792,label:'Tło gildii'}),
 art:Object.freeze({width:730,height:602,label:'Grafika gildyjna'})
});
const MAX_BODY=6*1024*1024,MAX_BYTES=3*1024*1024;
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const reply=(status,body)=>({status,body});
export async function readGuildImage(pool,sha){
 return (await pool.query('SELECT bytes FROM guild_images WHERE sha256=$1 LIMIT 1',[sha])).rows[0]?.bytes??null;
}
// Waliduje PNG jak avatar, ale z wymiarami danego rodzaju grafiki; przeplot odrzucamy, bo dekoder nie ogranicza wtedy rozmiaru danych.
export function guildArtPng(kind,base64){
 const spec=guildArtSpecs[kind];
 if(!spec)throw Error('invalid_request');
 if(typeof base64!=='string'||Buffer.from(base64,'base64')[28]!==0)throw Error('invalid_asset');
 const png=sanitizeGamePng(base64);
 if(png.width!==spec.width||png.height!==spec.height)throw Error('invalid_size');
 if(png.bytes.length>MAX_BYTES)throw Error('invalid_asset');
 return png;
}
export function guildArtHandler(auth,pool){
 return async(req,path)=>{
  const match=/^\/api\/v1\/characters\/([^/]+)\/guild\/art\/(logo|background|art)$/.exec(path);
  if(!match)return null;
  if(!['PUT','DELETE'].includes(req.method))return {...reply(405,{error:'method_not_allowed'}),headers:{Allow:'PUT, DELETE'}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1],account=token?await auth.authenticate(token):null;
  if(!account)return reply(401,{error:'unauthorized'});
  const [,id,kind]=match;
  if(!uuid.test(id))return reply(404,{error:'not_found'});
  let png=null;
  if(req.method==='PUT'){
   try{
    if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))throw Error('invalid_asset');
    let size=0;const chunks=[];for await(const chunk of req){size+=chunk.length;if(size>MAX_BODY)throw Error('invalid_asset');chunks.push(chunk);}
    const data=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if(!data||typeof data!=='object'||Object.keys(data).join()!=='base64')throw Error('invalid_asset');
    png=guildArtPng(kind,data.base64);
   }catch(error){return reply(400,{error:error.message==='invalid_size'?'guild_art_size':'invalid_guild_art'});}
  }
  const c=await pool.connect();
  try{
   await c.query('BEGIN');
   // Zmieniać grafiki może przywódca albo członek z prawem „Zarządzanie”.
   const {rows:[row]}=await c.query('SELECT m.guild_id,m.permissions,g.leader_id FROM characters c JOIN guild_members m ON m.character_id=c.id JOIN guilds g ON g.id=m.guild_id WHERE c.id=$1 AND c.account_id=$2 FOR UPDATE OF g',[id,account.id]);
   if(!row){await c.query('ROLLBACK');return reply(404,{error:'not_found'});}
   if(row.leader_id!==id&&!row.permissions.includes('manage')){await c.query('ROLLBACK');return reply(403,{error:'guild_forbidden'});}
   if(req.method==='DELETE')await c.query('DELETE FROM guild_images WHERE guild_id=$1 AND kind=$2',[row.guild_id,kind]);
   else await c.query('INSERT INTO guild_images(guild_id,kind,sha256,bytes) VALUES($1,$2,$3,$4) ON CONFLICT(guild_id,kind) DO UPDATE SET sha256=excluded.sha256,bytes=excluded.bytes,updated_at=now()',[row.guild_id,kind,png.sha256,png.bytes]);
   await c.query('INSERT INTO guild_activity(guild_id,actor_id,action,details) VALUES($1,$2,$3,$4::jsonb)',[row.guild_id,id,'update_art',JSON.stringify({kind,removed:req.method==='DELETE'})]);
   await c.query('COMMIT');
   return reply(200,{kind,sha256:png?.sha256??null});
  }catch(error){await c.query('ROLLBACK');throw error;}finally{c.release();}
 };
}
