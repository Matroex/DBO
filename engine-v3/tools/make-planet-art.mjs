// Generuje podłoże map planet podboju (8×8 kafelków po 32 px = 256×256 px) w kolorach każdej planety.
// Uruchomienie: node tools/make-planet-art.mjs  → zapisuje assets/world/planets/<id>.png (katalog w korzeniu repozytorium).
import {PNG} from 'pngjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {conquestPlanets} from '../src/character/guild-planets.mjs';
const out=fileURLToPath(new URL('../../assets/world/planets/',import.meta.url));
mkdirSync(out,{recursive:true});
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
const mix=(a,b,t)=>a.map((v,i)=>Math.round(v+(b[i]-v)*t));
// Szum zależny tylko od współrzędnych i ziarna planety, więc obrazy są powtarzalne.
const hash=(x,y,seed)=>{let h=(x*374761393+y*668265263+seed*2246822519)|0;h=(h^(h>>>13))*1274126177|0;return ((h^(h>>>16))>>>0)/4294967295;};
const smooth=(x,y,seed,cell)=>{
 const gx=Math.floor(x/cell),gy=Math.floor(y/cell),fx=x/cell-gx,fy=y/cell-gy;
 const s=t=>t*t*(3-2*t);
 const a=hash(gx,gy,seed),b=hash(gx+1,gy,seed),c=hash(gx,gy+1,seed),d=hash(gx+1,gy+1,seed);
 return a+(b-a)*s(fx)+(c-a)*s(fy)+(a-b-c+d)*s(fx)*s(fy);
};
for(const [index,planet] of conquestPlanets.entries()){
 const base=rgb(planet.style.base),accent=rgb(planet.style.accent),dark=rgb(planet.style.dark);
 const png=new PNG({width:256,height:256});
 for(let y=0;y<256;y++)for(let x=0;x<256;x++){
  const n=smooth(x,y,index+1,48)*.6+smooth(x,y,index+101,16)*.3+smooth(x,y,index+201,5)*.1;
  let color=mix(mix(dark,base,.55+n*.45),accent,Math.max(0,n-.62)*1.6);
  const edge=Math.min(x,y,255-x,255-y);
  if(edge<32){
   // Obramowanie: ciemny mur z cegłami i jasnym brzegiem od strony pola gry.
   const brick=((Math.floor(y/8)%2?x+4:x)%16<1)||y%8<1;
   color=mix(dark,[8,10,16],.55+n*.2);
   if(brick)color=mix(color,[0,0,0],.45);
   if(edge>=29)color=mix(accent,dark,.35);
   if(edge<3)color=[8,10,16];
  }else{
   const shade=Math.max(0,1-(edge-32)/24);
   color=mix(color,dark,shade*.5);
  }
  const i=(y*256+x)*4;
  png.data[i]=color[0];png.data[i+1]=color[1];png.data[i+2]=color[2];png.data[i+3]=255;
 }
 writeFileSync(out+planet.id+'.png',PNG.sync.write(png));
}
console.log('Zapisano '+conquestPlanets.length+' grafik w '+out);

// Ikony planet (160×160, przezroczyste tło): kula z oświetleniem, fakturą zależną od rodzaju planety, atmosferą i (opcjonalnie) pierścieniem.
const fbm=(u,v,seed,scale)=>{let sum=0,amp=.5,norm=0;for(let i=0;i<5;i++){sum+=amp*smooth(u*scale*2**i,v*scale*2**i,seed+i*13,1);norm+=amp;amp/=2;}return sum/norm;};
const clamp01=x=>Math.max(0,Math.min(1,x));
function surface(kind,u,v,seed,base,accent,dark){
 if(kind==='earth'){
  const land=fbm(u,v,seed,3),cloud=fbm(u+.3,v,seed+50,4);
  let c=land>.5?mix(mix(base,accent,.55),dark,clamp01((land-.5)*2)*.5):mix(dark,base,clamp01(land*1.5));
  if(land>.5&&Math.abs(v-.5)>.4)c=mix(c,[240,248,255],.7);
  return mix(c,[255,255,255],clamp01((cloud-.55)*3)*.7);
 }
 if(kind==='desert'){
  const t=fbm(u*1.2,v*3,seed,4),crater=smooth(u*14,v*14,seed+9,1);
  let c=mix(dark,accent,clamp01(t*1.3));c=mix(base,c,.65);
  return mix(c,dark,clamp01((crater-.82)*5)*.55);
 }
 if(kind==='lava'){
  const n=fbm(u,v,seed,4),ridge=1-Math.abs(n-.5)*2;
  let c=mix(dark,base,clamp01(n*1.4));
  return mix(c,accent,clamp01((ridge-.86)*9)*.95);
 }
 if(kind==='ice'){
  const n=fbm(u,v,seed,5),crack=Math.abs(smooth(u*9,v*9,seed+4,1)-.5);
  let c=mix(base,accent,clamp01(n*1.5));
  c=mix(c,[255,255,255],clamp01((Math.abs(v-.5)-.3)*4)*.8);
  return mix(c,dark,clamp01((.05-crack)*14)*.6);
 }
 const band=.5+.5*Math.sin(v*22+fbm(u,v,seed,3)*5.5);
 return mix(mix(dark,base,band),accent,clamp01((fbm(u*2,v*9,seed+7,3)-.55)*3)*.8);
}
const over=(dst,i,rgb2,a)=>{const da=dst[i+3]/255,oa=a+da*(1-a);if(oa<=0)return;for(let k=0;k<3;k++)dst[i+k]=Math.round((rgb2[k]*a+dst[i+k]*da*(1-a))/oa);dst[i+3]=Math.round(oa*255);};
const light=(()=>{const l=[-.5,-.55,.67],m=Math.hypot(...l);return l.map(x=>x/m);})();
for(const [index,planet] of conquestPlanets.entries()){
 const base=rgb(planet.style.base),accent=rgb(planet.style.accent),dark=rgb(planet.style.dark),seed=index*31+5;
 const S=160,R=40,png=new PNG({width:S,height:S}),d=png.data;
 const ringAt=(dx,dy)=>{const a=-18*Math.PI/180,rx=dx*Math.cos(a)-dy*Math.sin(a),ry=dx*Math.sin(a)+dy*Math.cos(a),e=Math.hypot(rx,ry/.28);return {e,front:ry>0,alpha:e>1.3&&e<1.85?.9*(.45+.55*Math.abs(Math.sin(e*38))):0};};
 for(let y=0;y<S;y++)for(let x=0;x<S;x++){
  const dx=(x-S/2+.5)/R,dy=(y-S/2+.5)/R,r2=dx*dx+dy*dy,i=(y*S+x)*4;
  const ring=planet.style.ring?ringAt(dx,dy):{alpha:0};
  // pierścień za planetą
  if(ring.alpha&&!ring.front&&r2>1)over(d,i,mix(accent,dark,.3),ring.alpha);
  // atmosfera
  if(r2>1&&r2<1.45){const edge=1-(Math.sqrt(r2)-1)/.2;if(edge>0)over(d,i,accent,edge*edge*.55*(dx*light[0]+dy*light[1]<0?1:.45));}
  if(r2<=1){
   const nz=Math.sqrt(1-r2),diff=Math.max(0,dx*light[0]+dy*light[1]+nz*light[2]);
   const u=Math.atan2(dx,nz)/Math.PI*.5+.5,v=Math.asin(Math.max(-1,Math.min(1,dy)))/Math.PI+.5;
   let c=surface(planet.kind,u,v,seed,base,accent,dark);
   const k=.22+.95*diff**.9,spec=Math.max(0,diff-.82)*1.6,rim=(1-nz)**3*.55*(diff>.2?1:.4);
   c=c.map((q,j)=>Math.min(255,Math.round(q*k+255*spec*.35+accent[j]*rim)));
   over(d,i,c,1);
  }
  // pierścień przed planetą
  if(ring.alpha&&ring.front)over(d,i,mix(accent,base,.25),ring.alpha);
 }
 writeFileSync(out+'icon-'+planet.id+'.png',PNG.sync.write(png));
}
// Tło panelu planet: droga mleczna z pyłem, mgławice i gwiazdy (640×1056).
{
 const W=640,H=1056,png=new PNG({width:W,height:H,colorType:2,inputColorType:6,inputHasAlpha:true}),d=png.data;
 const stars=[];
 for(let k=0;k<70;k++)stars.push([hash(k,1,900)*W,hash(k,2,900)*H,2+hash(k,3,900)*4,.5+hash(k,4,900)*.5]);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const nx=x/W,ny=y/H;
  // pas drogi mlecznej biegnie ukośnie z prawego górnego do lewego dolnego rogu
  const dist=((nx-.5)*Math.cos(1.0)+(ny-.5)*Math.sin(1.0)),along=(ny-.5)*Math.cos(1.0)-(nx-.5)*Math.sin(1.0);
  const grain=smooth(x,y,3,90)*.55+smooth(x,y,4,30)*.3+smooth(x,y,5,9)*.15;
  const band=Math.exp(-(((dist+.06*Math.sin(along*6))/.2)**2))*(.55+grain*.9),core=Math.exp(-((dist/.07)**2))*(.4+grain);
  const dust=clamp01((smooth(x,y,8,60)*.6+smooth(x,y,9,18)*.4-.45)*3.2)*Math.exp(-((dist/.14)**2));
  let c=mix([1,3,10],[8,16,40],ny);
  c=mix(c,[110,120,225],clamp01(band*.55));
  c=mix(c,[255,230,190],clamp01(core*.55));
  c=mix(c,[190,90,170],clamp01(smooth(x,y,12,140)*.9-.5)*.35*(1-band*.5));
  c=c.map(q=>q*(1-dust*.7));
  // gwiazdy: im bliżej pasa, tym gęściej
  const h=hash(x,y,77),density=.9965-band*.012;
  let add=0;if(h>density)add=90+(h-density)/(1-density)*165;
  for(const [sx,sy,sr,sb] of stars){const dd=Math.hypot(x-sx,y-sy);if(dd<sr*2.2)add=Math.max(add,255*sb*Math.exp(-((dd/sr)**2)*1.4));}
  const i=(y*W+x)*4;
  d[i]=Math.min(255,Math.round(c[0]+add));d[i+1]=Math.min(255,Math.round(c[1]+add*.96));d[i+2]=Math.min(255,Math.round(c[2]+add*.9));d[i+3]=255;
 }
 writeFileSync(out+'space.png',PNG.sync.write(png,{colorType:2}));
}
console.log('Zapisano ikony planet i tło kosmosu.');
