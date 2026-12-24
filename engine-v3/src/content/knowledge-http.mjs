// Player-facing, read-only projection of the current published catalog.
import {cardItemIds} from './card-rules.mjs';
const categories=new Set(['item','race','technique','enemy']);
const reply=(status,body)=>({status,body});
export function projectKnowledge(row){
 const d=row.data??{};
 if(!categories.has(row.kind)||typeof d.name!=='string')return null;
 if(row.kind==='item'&&d.slot==='quest'||row.kind==='enemy'&&!['mob','boss'].includes(d.mode))return null;
 const result={id:row.id,kind:row.kind,name:d.name};
 if(row.kind==='item')Object.assign(result,{slot:d.slot,requiredLevel:d.requiredLevel??1,requiredRace:d.requiredRace??null,...(d.requiredRaces?{requiredRaces:d.requiredRaces}:{}),qualities:Array.isArray(d.qualityIds)?d.qualityIds:[]});
 if(row.kind==='race')result.creationEnabled=d.creationEnabled===true;
 if(row.kind==='enemy')Object.assign(result,{mode:d.mode,level:d.level});
 return result;
}
export function knowledgeHandler(auth,pool){
 return async(req,path)=>{
  if(path!=='/api/v1/knowledge')return null;
  if(req.method!=='GET')return {...reply(405,{error:'method_not_allowed'}),headers:{Allow:'GET'}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  if(!token||!await auth.authenticate(token))return reply(401,{error:'unauthorized'});
  const url=new URL(req.url,'http://localhost');
  const kind=url.searchParams.get('kind')??'item',query=(url.searchParams.get('q')??'').trim(),rawPage=url.searchParams.get('page')??'1';
  if(!categories.has(kind)||query.length>100||! /^[1-9][0-9]{0,3}$/.test(rawPage))return reply(400,{error:'invalid_request'});
  const page=Number(rawPage),size=30;
  // One SQL statement observes a single published revision, with literal substring search.
  const {rows}=await pool.query(`SELECT d.kind,d.definition_id AS id,d.data FROM content_definitions d
   JOIN content_revisions r ON r.id=d.revision_id AND r.status='published'
   WHERE d.kind=$1 AND jsonb_typeof(d.data->'name')='string'
   AND ($1<>'item' OR d.data->>'slot' IS DISTINCT FROM 'quest')
   AND ($1<>'item' OR d.definition_id<>ALL($5::text[]) OR EXISTS(SELECT 1 FROM content_definitions x WHERE x.revision_id=r.id AND x.kind='combat_rules' AND x.definition_id='card_rules' AND x.data->>'enabled'='true'))
   AND ($1<>'enemy' OR d.data->>'mode' IN ('mob','boss'))
   AND strpos(lower(d.data->>'name'),lower($2))>0
   ORDER BY lower(d.data->>'name'),d.definition_id LIMIT $3 OFFSET $4`,[kind,query,size+1,(page-1)*size,cardItemIds]);
  return reply(200,{page,hasNext:rows.length>size,entries:rows.slice(0,size).map(projectKnowledge).filter(Boolean)});
 };
}
