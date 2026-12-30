import {techniqueUpgradeService} from './technique-upgrade.mjs';
import {characterParticles} from './particles.mjs';
import {setTransformation} from './transformation-state.mjs';
import {devilFormSql} from './staff-titles.mjs';
import {quickSlots} from './quick-slots.mjs';
const transformationsPattern=/^\/api\/v1\/characters\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/transformations$/i;
const particlesPattern=/^\/api\/v1\/characters\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/particles$/i;
const quickSlotsPattern=/^\/api\/v1\/characters\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/quick-slots$/i;
const pattern=/^\/api\/v1\/characters\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/techniques$/i;
const reply=(status,body)=>({status,body});
export function techniqueHandler(auth,pool){
 return async(req,path)=>{
  // Lekki odczyt liczników cząsteczek (pulpit, karty technik).
  const particlesId=particlesPattern.exec(path)?.[1];
  if(particlesId){
   if(req.method!=='GET')return {...reply(405,{error:'method_not_allowed'}),headers:{Allow:'GET'}};
   const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
   const account=token?await auth.authenticate(token):null;if(!account)return reply(401,{error:'unauthorized'});
   const own=await pool.query('SELECT 1 FROM characters WHERE id=$1 AND account_id=$2',[particlesId,account.id]);
   if(!own.rowCount)return reply(404,{error:'not_found'});
   const {rows:[revision]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
   return reply(200,{particles:revision?await characterParticles(pool,particlesId,revision.id):[]});
  }
  const quickId=quickSlotsPattern.exec(path)?.[1];
  if(quickId){
   if(req.method!=='GET')return {...reply(405,{error:'method_not_allowed'}),headers:{Allow:'GET'}};
   const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
   const account=token?await auth.authenticate(token):null;if(!account)return reply(401,{error:'unauthorized'});
   try{return reply(200,await quickSlots(pool,account.id,quickId));}
   catch(e){if(e.message==='not_found')return reply(404,{error:e.message});throw e;}
  }
  // Włączenie albo wyłączenie przemiany (PvM).
  const transformId=transformationsPattern.exec(path)?.[1];
  if(transformId){
   if(req.method!=='POST')return {...reply(405,{error:'method_not_allowed'}),headers:{Allow:'POST'}};
   const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
   const account=token?await auth.authenticate(token):null;if(!account)return reply(401,{error:'unauthorized'});
   let input;
   try{
    if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))throw Error();
    const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>512)throw Error();chunks.push(chunk);}
    input=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!['techniqueId','action'].includes(k)))throw Error();
   }catch{return reply(400,{error:'invalid_request'});}
   try{return reply(200,await setTransformation(pool,account.id,transformId,input));}
   catch(e){const status={invalid_request:400,not_found:404,technique_locked:409,technique_not_transformation:409}[e.message];if(status)return reply(status,{error:e.message});throw e;}
  }
  const id=pattern.exec(path)?.[1];if(!id)return null;
  if(!['GET','POST'].includes(req.method))return {...reply(405,{error:'method_not_allowed'}),headers:{Allow:'GET, POST'}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;if(!account)return reply(401,{error:'unauthorized'});
  let input=null;
  if(req.method==='POST'){
   try{
    if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))throw Error();
    const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>1024)throw Error();chunks.push(chunk);}
    input=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    // bonusId: zakup poziomu bonusu puli formy; wtedy expectedRank to obecny poziom bonusu (0 = nieodblokowany).
    const pooled=input&&input.bonusId!==undefined;
    if(!input||Object.keys(input).length!==(pooled?4:3)||(pooled&&!/^[a-zA-Z]{1,40}$/.test(input.bonusId))||typeof input.expectedRevisionId!=='string'||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(input.expectedRevisionId)||typeof input.techniqueId!=='string'||! /^[a-z0-9][a-z0-9_.:-]{0,127}$/.test(input.techniqueId)||!Number.isInteger(input.expectedRank)||input.expectedRank<(pooled?0:1)||input.expectedRank>(pooled?99:4))throw Error();
   }catch{return reply(400,{error:'invalid_request'});}
  }
  try{
   const result=await techniqueUpgradeService(pool,account.id,id,input);
   const {rows:[look]}=await pool.query('SELECT '+devilFormSql('$1')+' AS "devilForm"',[id]);
   return reply(200,{...result,devilForm:look.devilForm});
  }
  catch(e){
   if(e.message==='not_found')return reply(404,{error:e.message});
   if(['technique_locked','technique_rank_conflict','technique_revision_conflict','technique_upgrade_unavailable','rebirth_required','required_level','required_ki','required_divine_ki','insufficient_gold','insufficient_particles','bonus_unavailable','Insufficient funds'].includes(e.message))return reply(409,{error:e.message==='Insufficient funds'?'insufficient_gold':e.message});
   throw e;
  }
 };
}
