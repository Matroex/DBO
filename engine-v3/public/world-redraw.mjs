// Co ile ms interwał mapy ma ją przerysować; Infinity = wcale.
export function redrawEvery({rafRunning,fastFrame,portal,moving,terrainMoving}){
 // Pętla rAF rysuje już każdą klatkę.
 if(rafRunning)return Infinity;
 if(fastFrame)return 0;
 // Portal co ok. 100 ms (próg 90 ms znosi rozrzut zegara 50 ms), reszta co ok. 150 ms.
 if(portal)return 90;
 return moving()||terrainMoving()?120:Infinity;
}

// Czy pętla rAF ma narysować tę klatkę. Własny ruch i ostatnia klatka pętli zawsze; sami inni (gracze, bossowie) ok. 30 razy na sekundę, a próg 30 ms znosi rozrzut zegara klatek.
export function frameDue({ownMoved,last,sinceDrawn}){
 return ownMoved||last||sinceDrawn>=30;
}
