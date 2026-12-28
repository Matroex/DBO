import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewWorldConnectivity} from '../src/battle/world-connectivity-review.mjs';
const map=(id,blocked=[])=>({id,name:id,sizeX:10,sizeY:10,spawn:{x:48,y:48},portals:[],geometry:{width:320,height:320,blocked}});
const pack=(...maps)=>({version:2,maps});
const start={mapId:'a',x:48,y:48};
const quest={id:'q',kind:'quest',data:{steps:[{mapId:'a',point:{x:270,y:270}}]}};
test('continuous sampled paths reach a portal, quest marker and pickup in an open map',()=>{
 const a=map('a'),b=map('b');a.portals=[{portalId:'ab',x:270,y:270,to:'b',arrivalMode:'spawn'}];
 const report=reviewWorldConnectivity(pack(a,b),[quest,{id:'p',kind:'pickup',data:{mapId:'b',x:200,y:200}}],{starter:start});
 assert.equal(report.warningCount,0);assert.equal(report.portalReachableMaps,2);assert.equal(report.mapResults[0].components,1);
});
test('solid wall isolates a portal, pickup and quest marker despite valid local points',()=>{
 const a=map('a',[[155,0,165,320]]),b=map('b');a.portals=[{portalId:'ab',x:270,y:270,to:'b',arrivalMode:'spawn'}];
 const report=reviewWorldConnectivity(pack(a,b),[quest,{id:'p',kind:'pickup',data:{mapId:'a',x:270,y:200}}],{starter:start});
 assert.equal(report.mapResults[0].components,2);assert.equal(report.portalReachableMaps,1);
 for(const code of ['portal_path_not_found_from_entry','quest_marker_path_not_found_from_entry','pickup_path_not_found_from_entry','no_sampled_portal_route_from_starter'])assert.ok(report.warnings.some(w=>w.code===code),code);
});
test('a gap with a verified route does not produce a false wall warning',()=>{
 const a=map('a',[[155,0,165,100],[155,200,165,320]]);
 const report=reviewWorldConnectivity(pack(a),[quest],{starter:start});
 assert.equal(report.mapResults[0].components,1);assert.equal(report.warningCount,0);
});
test('analysis is bounded and reports unavailable or over-budget geometry',()=>{
 const a=map('a',Array.from({length:5000},()=>[0,0,1,1]));a.geometry.width=a.geometry.height=3200;
 const result=reviewWorldConnectivity(pack(a,map('b')) ,[],{starter:start});
 assert.equal(result.mapResults[0].status,'inconclusive');assert.ok(result.warnings.some(w=>w.code==='connectivity_budget_exhausted'));
});

test('archived unclaimed pickups are included in connectivity diagnostics even after removal from live catalog',()=>{
 const a=map('a',[[155,0,165,320]]);
 const pendingPickups=[{pickup:{id:'old-pickup',mapId:'a',x:270,y:200},affected:'2'}];
 const report=reviewWorldConnectivity(pack(a),[],{starter:start,pendingPickups});
 assert.ok(report.warnings.some(w=>w.code==='active_pickup_path_not_found_from_entry'&&w.target==='old-pickup'));
 assert.ok(report.warnings.some(w=>w.code==='no_sampled_portal_route_to_active_pickup'));
 assert.equal(report.targetsChecked,1);
});

test('the largest creator map is analysed to its right edge, not skipped as too big or too dense',()=>{
 const a=map('a',[[6000,0,6016,3200],...Array.from({length:399},()=>[0,0,1,1])]);
 a.geometry.width=6400;a.geometry.height=3200;
 const report=reviewWorldConnectivity(pack(a),[{id:'p',kind:'pickup',data:{mapId:'a',x:6300,y:200}}],{starter:start});
 assert.equal(report.mapResults[0].status,'sampled');
 assert.ok(report.warnings.some(w=>w.code==='pickup_path_not_found_from_entry'));
});
