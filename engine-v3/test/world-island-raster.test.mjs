import test from 'node:test';import assert from 'node:assert/strict';
import {PNG} from 'pngjs';
import {decodeIslandRaster,sampleIslandRgba} from '../src/battle/world-island-raster.mjs';
import {islandGeometry} from '../src/battle/world-starter-geometry.mjs';
import {validateWorldStep} from '../src/battle/world-movement.mjs';
test('PNG sampling uses the original water threshold, alpha and expanded collision margin',()=>{
 const image=new PNG({width:30,height:30});
 for(let y=0;y<30;y++)for(let x=0;x<30;x++){
  const i=(y*30+x)*4,water=x>=14&&x<16&&y>=14&&y<16;
  image.data.set(water?[0,40,200,255]:[50,150,30,255],i);
 }
 const raster=decodeIslandRaster(PNG.sync.write(image));assert.equal(raster.rgba.length,900);
 assert.deepEqual(raster.rgba.slice((7*15+7)*4,(7*15+7)*4+4),[0,40,200,255]);
 const geometry=islandGeometry(raster.rgba);
 assert.throws(()=>validateWorldStep(geometry,{x:216,y:240},{x:216,y:240},1),/world_path_blocked/);
 assert.deepEqual(validateWorldStep(geometry,{x:200,y:240},{x:205,y:240},6),{x:205,y:240});
 assert.equal(geometry.complete,false);
 const tiny=new PNG({width:15,height:15});tiny.data.fill(0);tiny.data.set([100,10,10,255],0);assert.deepEqual(sampleIslandRgba(tiny).slice(0,4),[100,10,10,255]);
 assert.throws(()=>decodeIslandRaster(Buffer.from('not PNG')),/invalid_island_png/);
});
