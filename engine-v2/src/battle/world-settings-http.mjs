import {loadWorldSettings,saveWorldSettings,validateWorldSettings} from './world-settings.mjs';
const pattern=/^\/api\/v1\/characters\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/world-settings$/i;
export function worldSettingsHandler(auth,pool){
 return async(req,path)=>{
  const id=pattern.exec(path)?.[1];if(!id)return null;
  const reply=(status,body)=>({status,body});
  if(!['GET','POST'].includes(req.method))return {...reply(405,{error:'method_not_allowed'}),headers:{Allow:'GET, POST'}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;if(!account)return reply(401,{error:'unauthorized'});
  let input;
  if(req.method==='POST')try{
   if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))throw Error();
   const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>2048)throw Error();chunks.push(chunk);}
   input=validateWorldSettings(JSON.parse(Buffer.concat(chunks).toString('utf8')));
  }catch{return reply(400,{error:'invalid_request'});}
  const c=await pool.connect();
  try{
   await c.query('BEGIN');
   const own=await c.query('SELECT id FROM characters WHERE id=$1 AND account_id=$2 FOR UPDATE',[id,account.id]);
   if(!own.rowCount){await c.query('ROLLBACK');return reply(404,{error:'not_found'});}
   const settings=input?await saveWorldSettings(c,id,input):await loadWorldSettings(c,id);
   await c.query('COMMIT');return reply(200,{settings});
  }catch(e){await c.query('ROLLBACK');if(e.message==='technique_locked')return reply(409,{error:e.message});throw e;}finally{c.release();}
 };
}
