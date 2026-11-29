import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeMapGraph,linkReturnPortal} from '../public/world-map-graph.mjs';

const map=(id,portals=[])=>({id,name:id,sizeX:10,sizeY:10,geometry:{complete:true},portals});
const portal=(portalId,to,x=10,y=10)=>({portalId,to,x,y});
const fixture=()=>[map('a',[portal('out','b')]),map('b'),map('c')];
const options={sourceId:'a',portalId:'out',x:40,y:50,newId:'back'};

test('graph distinguishes disconnected maps and one-way routes',()=>{
 const graph=analyzeMapGraph(fixture(),'a');
 assert.deepEqual(graph.isolated,['c']);
 assert.deepEqual(graph.unreachable,['c']);
 assert.deepEqual(graph.noReturn,['b']);
 assert.equal(graph.components.length,2);
 assert.equal(graph.links[0].bidirectional,false);
});
test('graph reports missing destinations and gated links',()=>{
 const maps=fixture();maps[0].portals[0].requiredLevel=20;
 maps[1].portals.push(portal('broken','absent'));
 const graph=analyzeMapGraph(maps,'a');
 assert.equal(graph.links[0].gated,true);
 assert.equal(graph.missing[0].to,'absent');
});
test('return creation is atomic and preserves the original draft',()=>{
 const maps=fixture(),before=structuredClone(maps),next=linkReturnPortal(maps,options);
 assert.deepEqual(maps,before);
 assert.equal(next[0].portals[0].targetPortalId,'back');
 assert.equal(next[1].portals[0].targetPortalId,'out');
 assert.equal(next[0].geometry.complete,false);
 assert.equal(next[1].geometry.complete,false);
 assert.deepEqual(analyzeMapGraph(next,'a').noReturn,[]);
});
test('existing portal can be linked and repeated safely',()=>{
 const maps=fixture();maps[1].portals.push(portal('back','a'));
 const next=linkReturnPortal(maps,{...options,targetPortalId:'back'});
 assert.deepEqual(linkReturnPortal(next,{...options,targetPortalId:'back'}),next);
});
test('out-of-bounds or duplicate return portal rejected',()=>{
 assert.throws(()=>linkReturnPortal(fixture(),{...options,x:320}));
 const maps=fixture();maps[1].portals.push(portal('back','a',40,50));
 assert.throws(()=>linkReturnPortal(maps,options));
});
test('existing outbound target cannot be silently replaced',()=>{
 const maps=fixture();maps[0].portals[0].arrivalMode='portal';maps[0].portals[0].targetPortalId='other';
 const before=structuredClone(maps);
 assert.throws(()=>linkReturnPortal(maps,options),/inne powiązanie/);
 assert.deepEqual(maps,before);
});
test('third party incoming reference prevents conflicting pairing',()=>{
 const maps=fixture();maps[2].portals.push({...portal('third','a'),arrivalMode:'portal',targetPortalId:'out'});
 assert.throws(()=>linkReturnPortal(maps,options),/Inny portal/);
});
