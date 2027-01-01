import test from 'node:test';
import assert from 'node:assert/strict';
import {redrawEvery,frameDue} from '../public/world-redraw.mjs';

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

// Klatki narysowane w ciągu 6 s przez pętlę rAF ekranu o podanej częstotliwości.
function loopFramesPerSecond(hz,{ownMoved=false}={}){
 let drawnAt=0,frames=0;
 for(let i=1;i<=hz*6;i++){const time=1000+i*1000/hz;if(frameDue({ownMoved,last:false,sinceDrawn:time-drawnAt})){drawnAt=time;frames++;}}
 return frames/6;
}

test('[L11] sami inni gracze dostają ok. 30 klatek/s, także na szybkim ekranie',()=>{
 for(const hz of [60,90,120,144]){const fps=loopFramesPerSecond(hz);assert.ok(fps>=28&&fps<=31,hz+' Hz: '+fps);}
});

test('[L11] własny ruch rysuje każdą klatkę ekranu',()=>{
 for(const hz of [60,120])assert.equal(loopFramesPerSecond(hz,{ownMoved:true}),hz);
});

test('[L11] ostatnia klatka pętli nie przepada przez limit',()=>{
 assert.equal(frameDue({ownMoved:false,last:true,sinceDrawn:5}),true);
});

test('[L11] rozrzut zegara klatek nie zbija 60 Hz poniżej ok. 30 klatek/s',()=>{
 // Każda klatka przychodzi do 0,5 ms za wcześnie albo za późno; stałe ziarno daje ten sam przebieg.
 let seed=1,drawnAt=0,frames=0;
 const jitter=()=>(seed=seed*48271%2147483647)/2147483647-.5;
 for(let i=1;i<=3600;i++){const time=1000+i*1000/60+jitter();if(frameDue({ownMoved:false,last:false,sinceDrawn:time-drawnAt})){drawnAt=time;frames++;}}
 assert.ok(frames/60>=29,'klatek/s: '+frames/60);
});
