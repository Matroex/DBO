// Publikacja w trakcie aktywności (walka, sesja): idzie przez StudioPublication, więc test przechodzi te same
// kontrole i audyty co gra. Użycie: rozpocznij aktywność, opublikuj zmianę, rozlicz albo zakończ.
import assert from 'node:assert/strict';
import {createWorldRuntime} from '../../src/battle/world-runtime.mjs';
import {ContentStudioRepository} from '../../src/content/studio-repository.mjs';
import {StudioPublication} from '../../src/content/studio-publication.mjs';

// actorAccountId: konto zapisywane w dzienniku publikacji. Zwraca publish(change), gdzie change(c,revisionId) zmienia szkic.
export async function studioPublisher(pool,actorAccountId){
 const maps=(await (await createWorldRuntime(pool)).initialSnapshot()).maps,loadMaps=async()=>maps;
 const repository=new ContentStudioRepository(pool),studio=new StudioPublication(pool);
 return async change=>{
  const base=(await repository.published()).id,draft=(await repository.createDraft(base)).id;
  await change(pool,draft);
  const review=await studio.review(draft,loadMaps);
  assert.ok(review.ok,'publikacja odrzucona: '+JSON.stringify([review.issues,review.runtimeIssues]).slice(0,2000));
  await studio.activate({revisionId:draft,expectedPublishedId:base,expectedFingerprint:review.fingerprint,actorAccountId,loadMaps});
  return draft;
 };
}

// Zmiana wybranych pól jednej definicji w szkicu.
export const patchDefinition=(kind,definitionId,patch)=>async(c,revisionId)=>{
 const {rowCount}=await c.query('UPDATE content_definitions SET data=data||$4::jsonb WHERE revision_id=$1 AND kind=$2 AND definition_id=$3',[revisionId,kind,definitionId,JSON.stringify(patch)]);
 assert.equal(rowCount,1,'brak definicji '+kind+'/'+definitionId);
};
