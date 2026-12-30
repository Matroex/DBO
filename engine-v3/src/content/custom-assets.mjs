import {createHash} from 'node:crypto';
import {PNG} from 'pngjs';
const MAX_INPUT=4*1024*1024,MAX_OUTPUT=8*1024*1024,MAX_PIXELS=8000000,MAX_LIBRARY=1073741824;
const signature=Buffer.from([137,80,78,71,13,10,26,10]);
const reply=(status,body)=>({status,body});
const pathFor=sha=>'assets/custom/'+sha+'.png';
const project=a=>({path:pathFor(a.sha256),name:a.name,width:a.width,height:a.height});
// size: wymagany kwadrat (avatary). Sprawdzany przed dekodowaniem, a przeplot odrzucany,
// bo pngjs nie ogranicza wtedy rozpakowanych danych.
export function sanitizeGamePng(base64,size){
 if(typeof base64!=='string'||base64.length>Math.ceil(MAX_INPUT/3)*4||base64.length%4!==0||! /^[A-Za-z0-9+/]+={0,2}$/.test(base64))throw Error('invalid_asset');
 const input=Buffer.from(base64,'base64');if(input.toString('base64')!==base64)throw Error('invalid_asset');
 if(input.length<33||input.length>MAX_INPUT||!input.subarray(0,8).equals(signature)||input.toString('ascii',12,16)!=='IHDR')throw Error('invalid_asset');
 // pngjs przyjmuje kolejny IHDR i bierze z niego wymiary, więc sprawdzenia pierwszego nie wystarczą.
 for(let o=8;;){
  if(o+12>input.length)throw Error('invalid_asset');
  const length=input.readUInt32BE(o),type=input.toString('latin1',o+4,o+8);
  if(length>input.length-o-12||(o>8&&type==='IHDR'))throw Error('invalid_asset');
  if(type==='IEND')break;
  o+=12+length;
 }
 const width=input.readUInt32BE(16),height=input.readUInt32BE(20);
 if(!width||!height||width>4096||height>4096||width*height>MAX_PIXELS)throw Error('invalid_asset');
 if(size&&(width!==size||height!==size))throw Error('invalid_size');
 if(size&&input[28]!==0)throw Error('invalid_asset');
 let png,bytes;try{png=PNG.sync.read(input,{checkCRC:true});bytes=PNG.sync.write({width:png.width,height:png.height,data:png.data});}catch{throw Error('invalid_asset');}
 if(bytes.length>MAX_OUTPUT)throw Error('invalid_asset');
 return {sha256:createHash('sha256').update(bytes).digest('hex'),width,height,bytes};
}
// Wgrana grafika się nie zmienia (klucz to sha256 jej bajtów, wiersze są tylko dodawane), więc proces trzyma ostatnio
// używane w pamięci (LRU z limitem bajtów), a równoległe żądania o tę samą czekają na jeden odczyt. Braku nie zapamiętujemy.
export function customAssetReader(pool,maxBytes=64*1024*1024){
 const cache=new Map(),pending=new Map();let total=0;
 const load=async sha=>{
  const bytes=(await pool.query('SELECT bytes FROM custom_game_assets WHERE sha256=$1',[sha])).rows[0]?.bytes??null;
  if(bytes&&bytes.length<=maxBytes){
   cache.set(sha,bytes);total+=bytes.length;
   for(const [key,old] of cache){if(total<=maxBytes)break;cache.delete(key);total-=old.length;}
  }
  return bytes;
 };
 return async sha=>{
  if(!/^[a-f0-9]{64}$/.test(sha))return null;
  const hit=cache.get(sha);
  if(hit){cache.delete(sha);cache.set(sha,hit);return hit;}
  let read=pending.get(sha);
  if(!read){read=load(sha).finally(()=>pending.delete(sha));pending.set(sha,read);}
  return read;
 };
}
export function customAssetHandler(auth,pool){
 return async(req,path)=>{
  if(path!=='/api/v1/gm/assets')return null;
  if(!['GET','POST'].includes(req.method))return {...reply(405,{error:'method_not_allowed'}),headers:{Allow:'GET, POST'}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1],account=token?await auth.authenticate(token):null;
  if(!account)return reply(401,{error:'unauthorized'});
  if(!account.roles?.includes('admin'))return reply(403,{error:'forbidden'});
  if(req.method==='GET'){const {rows}=await pool.query('SELECT sha256,name,width,height FROM custom_game_assets ORDER BY created_at DESC,sha256 LIMIT 10000');return reply(200,{assets:rows.map(project)});}
  let data,png;try{
   if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))throw Error();
   let size=0;const chunks=[];for await(const chunk of req){size+=chunk.length;if(size>6*1024*1024)throw Error();chunks.push(chunk);}
   data=JSON.parse(Buffer.concat(chunks).toString('utf8'));
   if(!data||typeof data!=='object'||Array.isArray(data)||Object.keys(data).length!==2||typeof data.name!=='string'||!data.name.trim()||data.name.length>120||/[\x00-\x1f]/.test(data.name))throw Error();
   png=sanitizeGamePng(data.base64);
  }catch{return reply(400,{error:'invalid_asset'});}
  const c=await pool.connect();try{
   await c.query('BEGIN');await c.query('SELECT pg_advisory_xact_lock(21472043)');
   let {rows:[row]}=await c.query('SELECT sha256,name,width,height FROM custom_game_assets WHERE sha256=$1',[png.sha256]);
   if(!row){
    const {rows:[quota]}=await c.query('SELECT COALESCE(sum(octet_length(bytes)),0)::text AS bytes,count(*)::int AS count FROM custom_game_assets');
    if(BigInt(quota.bytes)+BigInt(png.bytes.length)>BigInt(MAX_LIBRARY)||quota.count>=10000){await c.query('ROLLBACK');return reply(409,{error:'asset_library_full'});}
    ({rows:[row]}=await c.query('INSERT INTO custom_game_assets(sha256,name,width,height,bytes,actor_account_id) VALUES($1,$2,$3,$4,$5,$6) RETURNING sha256,name,width,height',[png.sha256,data.name.trim(),png.width,png.height,png.bytes,account.id]));
    await c.query("INSERT INTO admin_audit(actor_id,action,target_id,details) VALUES($1,'upload_game_asset',$2,$3::jsonb)",[account.id,png.sha256,JSON.stringify({name:row.name,width:row.width,height:row.height})]);
   }
   await c.query('COMMIT');return reply(201,{asset:project(row)});
  }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 };
}

// Uploaded assets are immutable; all references must exist before activation.
export async function auditCustomAssetReferences(c,values){
 const wanted=new Set(),queue=[...values];
 while(queue.length){
  const v=queue.pop();
  if(typeof v==='string'){const m=/^assets\/custom\/([a-f0-9]{64})\.png$/.exec(v);if(m)wanted.add(m[1]);}
  else if(v&&typeof v==='object')for(const x of Object.values(v))queue.push(x);
 }
 if(!wanted.size)return [];
 const {rows}=await c.query('SELECT sha256 FROM custom_game_assets WHERE sha256=ANY($1::text[])',[[...wanted]]);
 const found=new Set(rows.map(r=>r.sha256));
 return [...wanted].filter(sha=>!found.has(sha)).sort().map(sha=>({id:'custom_asset',step:null,code:'missing_custom_asset',target:pathFor(sha)}));
}
