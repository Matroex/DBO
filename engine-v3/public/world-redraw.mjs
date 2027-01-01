// Co ile ms interwał mapy ma ją przerysować; Infinity = wcale.
export function redrawEvery({rafRunning,fastFrame,portal,moving,terrainMoving}){
 // Pętla rAF rysuje już każdą klatkę.
 if(rafRunning)return Infinity;
 if(fastFrame)return 0;
 // Portal co ok. 100 ms (próg 90 ms znosi rozrzut zegara 50 ms), reszta co ok. 150 ms.
 if(portal)return 90;
 return moving()||terrainMoving()?120:Infinity;
}
