const root='/api/v1/gm/world-editor';
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const reply=(status,body)=>({status,body});
async function body(req){
 if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))throw Error('invalid_request');
 let size=0;const chunks=[];
 for await(const chunk of req){size+=chunk.length;if(size>8*1024*1024)throw Error('invalid_request');chunks.push(chunk);}
 const v=JSON.parse(Buffer.concat(chunks).toString('utf8'));
 if(!v||typeof v!=='object'||Array.isArray(v))throw Error('invalid_request');
 return v;
}
// Staging only. Roles come from authenticated server sessions, never request bodies.
export function worldEditorHandler(auth,repository,{initialSnapshot,publication=null}){
 return async(req,path)=>{
  const actions=new Map([[root,'current'],[root+'/history','history'],[root+'/save','save'],[root+'/restore','restore']]);
  if(publication){actions.set(root+'/published','published');actions.set(root+'/draft-review','draft-review');actions.set(root+'/publish','publish');actions.set(root+'/geometry-review','geometry-review');actions.set(root+'/geometry-approve','geometry-approve');}
  const action=actions.get(path);if(!action)return null;
  const method=['save','restore','publish','geometry-review','geometry-approve','draft-review'].includes(action)?'POST':'GET';
  if(req.method!==method)return {...reply(405,{error:'method_not_allowed'}),headers:{Allow:method}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;
  if(!account)return reply(401,{error:'unauthorized'});
  if(!Array.isArray(account.roles)||!account.roles.some(r=>r==='gm'||r==='admin'))return reply(403,{error:'forbidden'});
  if(action==='current'){const row=await repository.current();return reply(200,{revisionId:row?.id??null,snapshot:row?.snapshot??await initialSnapshot()});}
  if(action==='history')return reply(200,{revisions:await repository.history()});
  if(action==='published'){const row=await publication.current(),active=await publication.active();return reply(200,{publicationId:row?.id??null,revisionId:row?.revision_id??null,activePublicationId:active?.id??null,activeRevisionId:active?.revision_id??null});}
  let x;try{x=await body(req);}catch{return reply(400,{error:'invalid_request'});}
  if(action==='draft-review'){
   if(Object.keys(x).length!==1||typeof x.revisionId!=='string'||!uuid.test(x.revisionId))return reply(400,{error:'invalid_request'});
   try{return reply(200,await publication.reviewDraft(x.revisionId));}
   catch(e){if(e.message==='editor_revision_conflict')return reply(409,{error:e.message});throw e;}
  }
  if(action==='geometry-review'||action==='geometry-approve'){
   if(Object.keys(x).length!==1||typeof x.publicationId!=='string'||!uuid.test(x.publicationId))return reply(400,{error:'invalid_request'});
   if(action==='geometry-approve'&&!account.roles.includes('admin'))return reply(403,{error:'forbidden'});
   try{return reply(200,action==='geometry-review'?await publication.review(x.publicationId):await publication.approveGeometry({...x,actorAccountId:account.id}));}
   catch(e){
    if(['editor_publication_conflict','editor_occupied_map_conflict','editor_required_world_conflict','editor_runtime_busy'].includes(e.message))return reply(409,{error:e.message});
    if(e.message==='geometry_review_failed')return reply(422,{error:e.message});
    throw e;
   }
  }
  if(action==='publish'){
   if(Object.keys(x).length!==2||typeof x.revisionId!=='string'||!uuid.test(x.revisionId)||!Object.hasOwn(x,'expectedPublicationId')||!(x.expectedPublicationId===null||typeof x.expectedPublicationId==='string'&&uuid.test(x.expectedPublicationId)))return reply(400,{error:'invalid_request'});
   try{const row=await publication.publish({...x,actorAccountId:account.id});return reply(200,{publicationId:row.id,revisionId:row.revision_id});}
   catch(e){if(['editor_revision_conflict','editor_publication_conflict','editor_occupied_map_conflict','editor_required_world_conflict','editor_runtime_busy'].includes(e.message))return reply(409,{error:e.message});throw e;}
  }
  const key=action==='save'?'snapshot':'revisionId';
  if(Object.keys(x).length!==2||!Object.hasOwn(x,'expectedRevisionId')||!Object.hasOwn(x,key)||!(x.expectedRevisionId===null||typeof x.expectedRevisionId==='string'&&uuid.test(x.expectedRevisionId))||(action==='restore'&&(typeof x.revisionId!=='string'||!uuid.test(x.revisionId))))return reply(400,{error:'invalid_request'});
  try{
   const row=await repository[action]({...x,actorAccountId:account.id});
   return reply(200,{revisionId:row.id,snapshot:row.snapshot});
  }catch(e){
   if(e.message==='editor_revision_conflict')return reply(409,{error:e.message});
   if(e.message==='editor_revision_missing')return reply(404,{error:e.message});
   if(['invalid_editable_world','invalid_editable_map','invalid_map_npcs','invalid_map_scenery','invalid_map_portals','invalid_map_geometry','invalid_world_geometry','missing_portal_destination','invalid_encounter_marker','invalid_portal_requirements','invalid_portal_destination','invalid_creator_terrain','missing_custom_asset'].includes(e.message))return reply(400,{error:e.message});
   throw e;
  }
 };
}
