import {sanitizeGamePng} from '../content/custom-assets.mjs';
export const avatarSize=170;
const MAX_BODY=400000;
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const reply=(status,body)=>({status,body});
export async function readAvatar(pool,sha){
 return (await pool.query('SELECT bytes FROM character_avatars WHERE sha256=$1 LIMIT 1',[sha])).rows[0]?.bytes??null;
}
export function avatarHandler(auth,pool){
 return async(req,path)=>{
  const match=/^\/api\/v1\/characters\/([^/]+)\/avatar$/.exec(path);
  if(!match)return null;
  if(!['PUT','DELETE'].includes(req.method))return {...reply(405,{error:'method_not_allowed'}),headers:{Allow:'PUT, DELETE'}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1],account=token?await auth.authenticate(token):null;
  if(!account)return reply(401,{error:'unauthorized'});
  const id=match[1];
  if(!uuid.test(id))return reply(404,{error:'not_found'});
  if(req.method==='DELETE'){
   const {rowCount}=await pool.query('WITH own AS (SELECT id FROM characters WHERE id=$1 AND account_id=$2), gone AS (DELETE FROM character_avatars WHERE character_id IN (SELECT id FROM own)) SELECT id FROM own',[id,account.id]);
   return rowCount?reply(200,{avatar:null}):reply(404,{error:'not_found'});
  }
  let png;
  try{
   if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))throw Error();
   let size=0;const chunks=[];for await(const chunk of req){size+=chunk.length;if(size>MAX_BODY)throw Error();chunks.push(chunk);}
   const data=JSON.parse(Buffer.concat(chunks).toString('utf8'));
   if(!data||typeof data!=='object'||Object.keys(data).join()!=='base64')throw Error();
   png=sanitizeGamePng(data.base64,avatarSize);
   if(png.bytes.length>262144)throw Error();
  }catch(e){return reply(400,{error:e.message==='invalid_size'?'avatar_size':'invalid_avatar'});}
  // FOR SHARE: równoległe usunięcie postaci nie zostawi po niej avatara.
  const {rowCount}=await pool.query(`INSERT INTO character_avatars(character_id,sha256,bytes)
   SELECT id,$3,$4 FROM characters WHERE id=$1 AND account_id=$2 FOR SHARE
   ON CONFLICT(character_id) DO UPDATE SET sha256=excluded.sha256,bytes=excluded.bytes,updated_at=now()`,[id,account.id,png.sha256,png.bytes]);
  return rowCount?reply(200,{avatar:png.sha256}):reply(404,{error:'not_found'});
 };
}
