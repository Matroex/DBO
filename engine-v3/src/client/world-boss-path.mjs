// Pozycja bossa to funkcja czasu na ścieżce wylosowanej przez serwer; serwer i przeglądarka liczą ją tak samo.
export const bossSpeed=35; // px/s
export const bossTouchRadius=32;
export function bossPosition(path,since,now){
 if(!Array.isArray(path)||!path.length)return null;
 const lengths=path.slice(1).map((p,i)=>Math.hypot(p[0]-path[i][0],p[1]-path[i][1])),total=lengths.reduce((a,b)=>a+b,0);
 if(!total)return {x:path[0][0],y:path[0][1]};
 // Po końcu ścieżki boss zawraca tą samą drogą.
 let left=(Math.max(0,now-since)/1000*bossSpeed)%(total*2);
 if(left>total)left=total*2-left;
 for(let i=0;i<lengths.length;i++){
  if(left<=lengths[i]&&lengths[i]){const t=left/lengths[i];return {x:path[i][0]+(path[i+1][0]-path[i][0])*t,y:path[i][1]+(path[i+1][1]-path[i][1])*t};}
  left-=lengths[i];
 }
 const last=path.at(-1);return {x:last[0],y:last[1]};
}
