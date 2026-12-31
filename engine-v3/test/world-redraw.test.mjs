import test from 'node:test';
import assert from 'node:assert/strict';
import {redrawEvery} from '../public/world-redraw.mjs';

// Liczba przerysowań na sekundę przy interwale 50 ms z play.mjs.
function framesPerSecond({rafRunning=false,fastFrame=false,portal=false,moving=false,terrainMoving=false}={}){
 const every=redrawEvery({rafRunning,fastFrame,portal,moving:()=>moving,terrainMoving:()=>terrainMoving});
 let last=0,frames=0;
 for(let now=1000;now<7000;now+=50)if(now-last>=every){last=now;frames++;}
 return frames/6;
}

test('[L6] mapa bez animacji nie jest przerysowywana',()=>{
 assert.equal(framesPerSecond(),0);
});

test('[L6] portal w kadrze animuje się co 100 ms, nie co 50 ms',()=>{
 assert.equal(framesPerSecond({portal:true}),10);
});

test('[L6] ruchomy teren i inne animacje dostają klatki co ok. 150 ms',()=>{
 for(const animated of [{terrainMoving:true},{moving:true}])assert.ok(framesPerSecond(animated)>6,JSON.stringify(animated));
});

test('[L6] gdy działa pętla rAF, interwał nie rysuje drugi raz',()=>{
 assert.equal(framesPerSecond({rafRunning:true,fastFrame:true,portal:true,terrainMoving:true}),0);
});

test('[L6] wejście przemiany dalej dostaje pełny rytm interwału',()=>{
 assert.equal(framesPerSecond({fastFrame:true}),20);
});
