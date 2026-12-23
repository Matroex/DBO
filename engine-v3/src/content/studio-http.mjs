import {pvpPools,lostPool} from '../battle/plan-pools.mjs';
import {upgradeRulesV1} from '../../dist/domain/upgrade-rules-v1.js';
import {previewItem} from './item-preview.mjs';
import {planBonusCatalog} from '../battle/stored-plans.mjs';
import {auditStudioContent} from './studio-audit.mjs';
import {medalMetrics,medalBonuses,medalTierNames} from '../character/medal-rules.mjs';
import {transformationForms} from '../character/transformations.mjs';
import {findReferences} from './studio-references.mjs';
const root='/api/v1/gm/content-studio';
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v);
const reply=(status,body)=>({status,body});
const validWorld=w=>w==null||exact(w,['revisionId','expectedPublicationId'])&&uuid(w.revisionId)&&(w.expectedPublicationId===null||uuid(w.expectedPublicationId));
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
async function body(req){
 if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))throw Error('invalid_request');
 const chunks=[];let size=0;
 for await(const chunk of req){size+=chunk.length;if(size>2*1024*1024)throw Error('invalid_request');chunks.push(chunk);}
 return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
// Panel Twórcy: wyłącznie konto z rolą admin.
export function contentStudioHandler(auth,repository,{loadMaps=async()=>[],loadItemArt=async()=>[],publication=null,loadWorldDraft=async()=>null}={}){
 // Pełne mapy szkicu (z NPC i spotkaniami); skróty katalogu nie wystarczą do szukania odwołań.
 const referenceMaps=async()=>(await loadWorldDraft())?.snapshot.maps??await loadMaps();
 return async(req,path)=>{
  const suffix=path===root?'':path.startsWith(root+'/')?path.slice(root.length):null;
  if(suffix===null)return null;
  const match=/^\/revision\/([^/]+)$/.exec(suffix);
  const audit=/^\/audit\/([^/]+)$/.exec(suffix);
  const usage=/^\/usage\/([^/]+)\/([a-z_]+)\/([a-z0-9_.:-]{1,128})$/.exec(suffix);
  const method=suffix===''||suffix==='/catalog'||suffix==='/drafts'||match||audit||usage||(publication&&suffix==='/history')?'GET':['/draft','/edit','/create','/remove','/release-review','/item-preview'].includes(suffix)||(publication&&['/publish','/restore'].includes(suffix))?'POST':null;
  if(!method)return reply(404,{error:'not_found'});
  if(req.method!==method)return {...reply(405,{error:'method_not_allowed'}),headers:{Allow:method}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;
  if(!account)return reply(401,{error:'unauthorized'});
  if(!Array.isArray(account.roles)||!account.roles.includes('admin'))return reply(403,{error:'forbidden'});
  try{
   if(publication&&suffix==='/history')return reply(200,{revisions:await publication.history()});
   if(suffix==='/drafts')return reply(200,{drafts:await repository.drafts()});
   if(usage){if(!uuid(usage[1]))return reply(400,{error:'invalid_request'});await repository.revision(usage[1]);return reply(200,{references:findReferences(await repository.definitions(usage[1]),await referenceMaps(),{kind:usage[2],id:usage[3]})});}
   if(suffix==='/catalog')return reply(200,{maps:await loadMaps(),planBonuses:planBonusCatalog(),planPools:{pvp:pvpPools,lost:lostPool},reforgeTargetLevel:upgradeRulesV1.reforgeLevel+1,reforgeTargets:Object.values(upgradeRulesV1.recipes).flatMap(book=>Object.values(book)),medalMetrics,medalBonuses,medalTierNames,transformationForms,itemArt:await loadItemArt()});
   if(suffix===''){const revision=await repository.published();return reply(200,{revision,definitions:await repository.definitions(revision.id)});}
   if(audit){if(!uuid(audit[1]))return reply(400,{error:'invalid_request'});await repository.revision(audit[1]);return reply(200,publication?await publication.review(audit[1],loadMaps):auditStudioContent(await repository.definitions(audit[1]),await loadMaps()));}
   if(match){if(!uuid(match[1]))return reply(400,{error:'invalid_request'});const revision=await repository.revision(match[1]);return reply(200,{revision,definitions:await repository.definitions(revision.id)});}
   let x;try{x=await body(req);}catch{return reply(400,{error:'invalid_request'});}
   if(publication&&['/publish','/restore'].includes(suffix)){
    const {world,restoreMaps,...base}=x??{};
    if(!exact(base,['revisionId','expectedPublishedId','expectedFingerprint'])||!uuid(x.revisionId)||!uuid(x.expectedPublishedId)||typeof x.expectedFingerprint!=='string'||! /^[a-f0-9]{64}$/.test(x.expectedFingerprint)||!validWorld(world)||!(restoreMaps===undefined||typeof restoreMaps==='boolean'&&suffix==='/restore'))return reply(400,{error:'invalid_request'});
    // Przy wydaniu z mapami audyt widzi mapy ze szkicu świata (o wskazanej wersji).
    let maps=loadMaps;
    if(world){const draft=await loadWorldDraft();if(draft?.revisionId!==world.revisionId)throw Error('editor_revision_conflict');maps=async()=>draft.maps;}
    return reply(200,await publication.activate({...base,world:world??null,restoreMaps:restoreMaps===true,actorAccountId:account.id,loadMaps:maps,restore:suffix==='/restore'}));
   }
   if(suffix==='/release-review'){
    if(!publication||!exact(x,['revisionId','includeMaps'])||!uuid(x.revisionId)||typeof x.includeMaps!=='boolean')return reply(400,{error:'invalid_request'});
    await repository.revision(x.revisionId);
    const draft=x.includeMaps?await loadWorldDraft():null;
    const report=await publication.review(x.revisionId,draft?async()=>draft.maps:loadMaps);
    // Przy przywracaniu posiadane, a nieznane tej wersji przedmioty zostaną przeniesione jako wycofane.
    const archived=(await repository.revision(x.revisionId)).status==='archived';
    if(archived){report.runtimeIssues=(report.runtimeIssues??[]).filter(i=>!(i.reason==='missing_definition'&&['inventory','market','mail'].includes(i.source)));report.ok=!report.issues.length&&!report.runtimeIssues.length;}
    return reply(200,{...report,changes:await publication.changes(x.revisionId,draft),world:draft?{revisionId:draft.revisionId,expectedPublicationId:draft.expectedPublicationId}:null});
   }
   if(suffix==='/remove'){
    if(!exact(x,['revisionId','kind','id','expectedData'])||!uuid(x.revisionId)||typeof x.id!=='string')return reply(400,{error:'invalid_request'});
    return reply(200,{removed:await repository.remove({...x,maps:await referenceMaps()})});
   }
   if(suffix==='/item-preview'){
    if(!exact(x,['revisionId','id','data','qualityId','level'])||!uuid(x.revisionId))return reply(400,{error:'invalid_request'});
    await repository.revision(x.revisionId);
    return reply(200,previewItem(await repository.definitions(x.revisionId),x));
   }
   if(suffix==='/draft'){
    if(!exact(x,['expectedPublishedId'])||!uuid(x.expectedPublishedId))return reply(400,{error:'invalid_request'});
    const revision=await repository.createDraft(x.expectedPublishedId);
    return reply(201,{revision,definitions:await repository.definitions(revision.id)});
   }
   if(suffix==='/create'){
    if(!exact(x,['revisionId','kind','id','data'])||!uuid(x.revisionId)||!(['quest','technique','pickup','item','enemy'].includes(x.kind)||x.kind==='combat_rules'&&x.id==='item_sets')||typeof x.id!=='string')return reply(400,{error:'invalid_request'});
    return reply(201,{definition:await repository.create(x)});
   }
   if(!exact(x,['revisionId','kind','id','expectedData','data'])||!uuid(x.revisionId)||typeof x.kind!=='string'||typeof x.id!=='string'||!x.expectedData||typeof x.expectedData!=='object'||Array.isArray(x.expectedData))return reply(400,{error:'invalid_request'});
   return reply(200,{definition:await repository.edit(x)});
  }catch(e){
   if(e.message==='content_revision_missing')return reply(404,{error:e.message});
   if(['content_revision_conflict','content_definition_conflict','content_not_draft','content_review_conflict','content_audit_failed','content_runtime_conflict','content_runtime_busy','item_structure_conflict','content_definition_referenced','content_definition_owned','release_geometry_failed','release_reference_failed','editor_revision_conflict','editor_publication_conflict','editor_occupied_map_conflict','editor_required_world_conflict','editor_runtime_busy'].includes(e.message))return reply(409,{error:e.message,...(e.details?{details:e.details}:{})});
   if(['invalid_content_identity','invalid_content_definition','invalid_technique_definition','invalid_pickup_definition','unsupported_content_kind'].includes(e.message))return reply(400,{error:e.message,...(e.details?{details:e.details}:{})});
   throw e;
  }
 };
}
