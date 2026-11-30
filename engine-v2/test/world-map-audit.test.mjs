import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {loadIslandRaster} from '../src/battle/world-island-raster.mjs';
import {createWorldMapCatalog} from '../src/battle/world-map-catalog.mjs';
import {auditWorldMaps} from '../src/battle/world-map-audit.mjs';
test('audit identifies missing geometry and blocked spawn without certifying drafts',async()=>{
 const rows=await auditWorldMaps(createWorldMapCatalog({version:1,maps:[]}));
 const byId=new Map(rows.map(r=>[r.id,r]));
 assert.equal(rows.length,14);
 assert.equal(byId.get('laguna').spawn,'walkable');
 assert.equal(byId.get('stadium').spawn,'walkable');
 assert.equal(byId.get('island').geometry,'missing');
 assert.equal(byId.get('laguna').geometry,'draft');
 assert.equal(rows.filter(r=>r.geometry==='complete').length,0);
});

import {validateWorldStep} from '../src/battle/world-movement.mjs';
test('stadium entry is inside original arena bounds and walkable without widening the arena',async()=>{
 const c=createWorldMapCatalog({version:1,maps:[]}),m=await c.loadMap(null,'stadium'),g=await c.loadGeometry(null,'stadium');
 assert.deepEqual(m.spawn,{x:160,y:208});
 assert.deepEqual(validateWorldStep(g,m.spawn,{x:160,y:160},48),{x:160,y:160});
 assert.throws(()=>validateWorldStep(g,m.spawn,{x:160,y:224},16),/world_path_blocked/);
});

test('draft collision audit reports blocked points and does not mutate approval',async()=>{
 const geometry={width:320,height:320,blocked:[[20,20,40,40]],complete:false};
 const maps=[{id:'a',spawn:{x:30,y:30},portals:[{x:10,y:10,to:'b',arrivalMode:'spawn'}]},{id:'b',spawn:{x:50,y:50},portals:[]}];
 const rows=await auditWorldMaps({loadMaps:async()=>maps,loadGeometry:async()=>geometry});
 assert.equal(rows[0].spawn,'world_path_blocked');
 assert.equal(rows[0].portals[0].source,'walkable');
 assert.equal(rows[0].portals[0].arrival,'walkable');
 assert.equal(rows[0].portals[0].geometryComplete,false);
 assert.equal(rows[1].geometry,'draft');
 assert.equal(geometry.complete,false);
});

test('audit covers every repository map including the real island raster without approving drafts',async t=>{
 const pack=JSON.parse(await readFile(new URL('../../data/gm-world-published.json',import.meta.url),'utf8'));
 const islandRaster=await loadIslandRaster();
 assert.ok(islandRaster,'the original island PNG must be available');
 const catalog=createWorldMapCatalog(pack,{islandRaster});
 const maps=await catalog.loadMaps();
 const rows=await auditWorldMaps(catalog);
 assert.equal(rows.length,14+pack.maps.length);
 assert.deepEqual(rows.map(row=>row.id),maps.map(map=>map.id));
 assert.equal(rows.filter(row=>row.geometry==='missing').length,0);
 assert.equal(rows.filter(row=>row.geometry==='complete').length,0);
 assert.equal(rows.find(row=>row.id==='island').geometry,'draft');
 assert.ok(rows.every((row,i)=>row.portals.length===maps[i].portals.length));
 const spawnReview=rows.filter(row=>row.spawn!=='walkable'&&row.entry!=='linked_portal_only').map(({id,spawn})=>({id,spawn}));
 const portalReview=rows.flatMap(row=>row.portals.filter(p=>p.interaction!=='walkable_sample'||p.arrival!=='walkable').map(p=>({mapId:row.id,...p})));
 const linkedOnly=rows.filter(row=>row.entry==='linked_portal_only').map(row=>row.id);
 const blockedMarkers=rows.flatMap(row=>row.portals.filter(p=>p.source!=='walkable').map(p=>({mapId:row.id,...p})));
 t.diagnostic(JSON.stringify({maps:rows.length,draftGeometry:rows.length,approvedGeometry:0,spawnReview,portalReview,linkedOnly,blockedMarkers}));
});

test('audit separates portal marker collision from the actual interaction range',async()=>{
 const maps=[{id:'a',spawn:{x:10,y:10},portals:[{x:100,y:100,to:'b',arrivalMode:'portal',targetPortalId:'b-return'}]},{id:'b',spawn:null,portals:[{portalId:'b-return',x:200,y:200,to:'a',arrivalMode:'spawn'}]}];
 const small={width:320,height:320,blocked:[[95,95,105,105]],complete:false};
 const large={...small,blocked:[[40,40,160,160]]};
 const c=g=>({loadMaps:async()=>maps,loadGeometry:async(_c,id)=>id==='a'?g:{...small,blocked:[]}});
 let rows=await auditWorldMaps(c(small));
 assert.equal(rows[0].portals[0].source,'world_path_blocked');
 assert.equal(rows[0].portals[0].interaction,'walkable_sample');
 assert.equal(rows[0].portals[0].arrival,'walkable');
 assert.equal(rows[1].entry,'linked_portal_only');
 assert.equal(rows[1].spawn,'missing_point');
 assert.equal(rows[0].portals[0].geometryComplete,false);
 rows=await auditWorldMaps(c(large));
 assert.equal(rows[0].portals[0].interaction,'no_walkable_sample');
 maps[0].portals[0].arrivalMode='spawn';
 rows=await auditWorldMaps(c(small));
 assert.equal(rows[1].entry,'spawn');
 assert.equal(rows[0].portals[0].arrival,'missing_point');
});

test('late story route uses actual published maps and collision-checked walking to the Bandit Land portal',async()=>{
 const {findTestWalk}=await import('./helpers/journey-walk.mjs');
 const {isNearWorldEncounter}=await import('../src/battle/world-encounter-geometry.mjs');
 const {reviewWorldGeometry}=await import('../src/battle/world-geometry-review.mjs');
 const {exportEditableWorld}=await import('../src/battle/world-map-editor.mjs');
 const pack=JSON.parse(await readFile(new URL('../../data/gm-world-published.json',import.meta.url),'utf8'));
 const catalog=createWorldMapCatalog(pack,{islandRaster:await loadIslandRaster()});
 const snapshot=await exportEditableWorld(catalog);
 const sector=snapshot.maps.find(m=>m.id==='centralSector'),bandit=snapshot.maps.find(m=>m.id==='banditLand'),stadium=snapshot.maps.find(m=>m.id==='nowa-mapa-5');
 assert.ok(sector&&bandit&&stadium);
 const path=findTestWalk(sector.geometry,sector.spawn,p=>isNearWorldEncounter(sector,{...p,mapId:sector.id},'mob'));
 assert.ok(path&&path.length>0,'Central Sector spawn must reach Opryszek encounter');
 const portal=sector.portals.find(p=>p.to===bandit.id);assert.ok(portal);
 const route=findTestWalk(sector.geometry,path.at(-1),p=>Math.hypot(p.x-portal.x,p.y-portal.y)<50);
 assert.ok(route&&route.length>0,'Opryszek encounter must reach Bandit Land portal');
 assert.doesNotThrow(()=>validateWorldStep(bandit.geometry,portal.destinationArrival,portal.destinationArrival,1));
 assert.doesNotThrow(()=>validateWorldStep(stadium.geometry,stadium.spawn,stadium.spawn,1));
 const review=reviewWorldGeometry(snapshot);
 for(const id of [sector.id,bandit.id,stadium.id])assert.equal(review.maps.find(m=>m.mapId===id).ok,true,id);
 assert.ok(snapshot.maps.every(m=>!m.geometry?.complete),'Test must not approve production geometry');
});
