// Generuje tymczasowe grafiki do kreatora map (obiekty, NPC i grupy ludzi), katalog dla kreatora
// (public/world-editor-extra.mjs) oraz listę prac dla grafika (docs/grafiki-do-zrobienia.md).
// Użycie: node tools/generate-editor-placeholders.mjs [--force]
// Bez --force istniejące pliki PNG zostają nietknięte, więc można tu wgrać docelowe grafiki pod tymi samymi nazwami.
import {PNG} from 'pngjs';
import {mkdirSync,existsSync,writeFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=join(dirname(fileURLToPath(import.meta.url)),'..'),repo=join(root,'..');
const force=process.argv.includes('--force');
const ART='assets/ui/map-editor/placeholders';

// ---------- Rysowanie ----------
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const shade=(c,f)=>c.map(v=>Math.max(0,Math.min(255,Math.round(v*f))));
const mix=(a,b,t)=>a.map((v,i)=>Math.round(v+(b[i]-v)*t));
function rng(seed){let a=seed>>>0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
class Canvas{
 constructor(w,h){this.w=w;this.h=h;this.d=new Uint8Array(w*h*4);}
 px(x,y,c,a=255){x=Math.round(x);y=Math.round(y);if(x<0||y<0||x>=this.w||y>=this.h)return;const i=(y*this.w+x)*4;this.d[i]=c[0];this.d[i+1]=c[1];this.d[i+2]=c[2];this.d[i+3]=a;}
 get(x,y){if(x<0||y<0||x>=this.w||y>=this.h)return null;const i=(y*this.w+x)*4;return this.d[i+3]?[this.d[i],this.d[i+1],this.d[i+2]]:null;}
 rect(x,y,w,h,c){for(let j=0;j<h;j++)for(let i=0;i<w;i++)this.px(x+i,y+j,c);}
 ellipse(cx,cy,rx,ry,c){for(let y=Math.floor(cy-ry);y<=Math.ceil(cy+ry);y++)for(let x=Math.floor(cx-rx);x<=Math.ceil(cx+rx);x++)if(((x-cx)/rx)**2+((y-cy)/ry)**2<=1)this.px(x,y,c);}
 poly(pts,c){
  const ys=pts.map(p=>p[1]),y0=Math.floor(Math.min(...ys)),y1=Math.ceil(Math.max(...ys));
  for(let y=y0;y<=y1;y++){
   const xs=[];
   for(let i=0;i<pts.length;i++){const [ax,ay]=pts[i],[bx,by]=pts[(i+1)%pts.length];if((ay<=y&&by>y)||(by<=y&&ay>y))xs.push(ax+(y-ay)/(by-ay)*(bx-ax));}
   xs.sort((a,b)=>a-b);
   for(let i=0;i+1<xs.length;i+=2)for(let x=Math.round(xs[i]);x<=Math.round(xs[i+1]);x++)this.px(x,y,c);
  }
 }
 line(x0,y0,x1,y1,c,t=1){
  const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0),1);
  for(let i=0;i<=n;i++){const x=x0+(x1-x0)*i/n,y=y0+(y1-y0)*i/n;for(let j=0;j<t;j++)for(let k=0;k<t;k++)this.px(x+j-(t>>1),y+k-(t>>1),c);}
 }
 blit(o,x,y){for(let j=0;j<o.h;j++)for(let i=0;i<o.w;i++){const k=(j*o.w+i)*4;if(o.d[k+3])this.px(x+i,y+j,[o.d[k],o.d[k+1],o.d[k+2]],o.d[k+3]);}}
 // Ciemniejsza krawędź wewnątrz sylwetki: obiekt zostaje czytelny na każdej mapie, a rozmiar pliku się nie zmienia.
 outline(f=.42){
  const edge=[];
  for(let y=0;y<this.h;y++)for(let x=0;x<this.w;x++)if(this.get(x,y)&&[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>!this.get(x+dx,y+dy)))edge.push([x,y]);
  for(const [x,y] of edge)this.px(x,y,shade(this.get(x,y),f));
 }
 png(){const p=new PNG({width:this.w,height:this.h});p.data=Buffer.from(this.d);return PNG.sync.write(p);}
}
const C=Object.fromEntries(Object.entries({
 black:'#1b1b22',white:'#f2f2f2',grey:'#7d8590',steel:'#9aa6b5',stone:'#8b8478',dark:'#3a3844',brown:'#7a4e2d',wood:'#8f6137',sand:'#d4b483',
 red:'#c8312f',orange:'#ee8a1c',yellow:'#f4d03a',lime:'#8fd23c',green:'#2f9e4d',teal:'#1fa3a3',cyan:'#46c9e8',blue:'#2f63d0',navy:'#22327a',purple:'#7b3fb5',pink:'#e66fa8',
 snow:'#f4f8fb',ice:'#bfe6f2',lava:'#ff6a1a',gold:'#e0b030',night:'#2b2438',
 skinTan:'#e0a870',skinLight:'#f1c9a0',skinDark:'#8a5a3a',skinGreen:'#7fc060',skinBlue:'#6ea6e0',skinPurple:'#a070c8',skinPink:'#f0a0c0',skinGrey:'#b8c0c8',skinRed:'#d86050'
}).map(([k,v])=>[k,hex(v)]));
const R=seed=>rng(seed);

// ---------- Obiekty ----------
function heightMountain(w,h,{peaks,rock,rockDark,snow=0,seed=1,baseline=h-3,top=0,cracks=true}){
 const c=new Canvas(w,h),r=R(seed);
 const surf=[];
 for(let x=0;x<w;x++){let hh=0;for(const p of peaks)hh=Math.max(hh,p.h-Math.abs(x-p.x)*p.slope+(r()-.5)*2.2);surf.push(Math.min(baseline-top,hh));}
 for(let x=1;x<w-1;x++){
  const side=peaks.reduce((b,p)=>Math.abs(x-p.x)<Math.abs(x-b.x)?p:b,peaks[0]);
  const yTop=baseline-surf[x];
  for(let y=Math.max(0,Math.round(yTop));y<=baseline;y++){
   let col=x<side.x?rock:rockDark;
   if(cracks&&r()<.06)col=shade(col,.8);
   if(snow&&y-yTop<snow*(1-Math.abs(x-side.x)/(w/2))+r()*1.5&&surf[x]>h*.35)col=C.snow;
   c.px(x,y,shade(col,1-(y-yTop)/ (h*3)));
  }
 }
 return c;
}
function bolt(c,x,y,len,col=C.yellow){
 const r=R(x*31+y);let cx=x,cy=y;
 for(let i=0;i<len;i+=4){const nx=cx+(i%8?-5:5)+Math.round((r()-.5)*3),ny=cy+4;c.line(cx,cy,nx,ny,col,2);c.line(cx,cy,nx,ny,C.white,1);cx=nx;cy=ny;}
}
function stormCloud(c,cx,cy,w){for(const [dx,dy,rx,ry] of [[-w/3,2,w/4,7],[0,-2,w/3,9],[w/3,2,w/4,7],[0,4,w/2.6,6]])c.ellipse(cx+dx,cy+dy,rx,ry,shade(C.night,1+ (dy<0?.25:0)));}
function cave(c,cx,cy,w,h,inner){c.ellipse(cx,cy,w/2,h,inner);c.rect(cx-w/2,cy,w+1,h+1,inner);for(let i=0;i<5;i++)c.px(cx-w/2+3+i*w/6,cy-h+1,shade(inner,1.6));}
const rockMound=(w,h,rock,seed)=>heightMountain(w,h,{peaks:[{x:w/2,h:h-6,slope:(h-6)/(w*.55)}],rock,rockDark:shade(rock,.72),seed,baseline:h-3});

const objects=[];
const obj=(key,name,group,w,h,desc,draw)=>objects.push({key:'ph-'+key,file:key,name,group,w,h,desc,draw});

obj('gora-z-piorunami','Góra z piorunami','Góry i jaskinie',112,104,'Wysoka, ciemna skała o poszarpanym szczycie. Nad wierzchołkiem granatowe burzowe chmury, w szczyt biją 2-3 żółto-białe pioruny. Klimat dalekiej, groźnej góry treningowej.',()=>{
 const c=heightMountain(112,104,{peaks:[{x:56,h:86,slope:1.7},{x:30,h:50,slope:1.4},{x:86,h:56,slope:1.5}],rock:[96,92,112],rockDark:[58,54,74],seed:7});
 stormCloud(c,56,12,70);bolt(c,48,20,50);bolt(c,66,22,38);bolt(c,22,44,18);c.outline();return c;});
obj('gora-sniezna','Góra śnieżna','Góry i jaskinie',96,96,'Wysoka góra z białą czapą śniegu na szczycie, szara skała niżej.',()=>{const c=heightMountain(96,96,{peaks:[{x:48,h:88,slope:1.9},{x:20,h:44,slope:1.3}],rock:C.stone,rockDark:shade(C.stone,.7),snow:20,seed:3});c.outline();return c;});
obj('gory-bliznieta','Góry bliźniacze','Góry i jaskinie',128,90,'Dwa podobnej wielkości szczyty obok siebie, połączone wspólną podstawą. Szara skała, odrobina zieleni u dołu.',()=>{const c=heightMountain(128,90,{peaks:[{x:36,h:76,slope:1.6},{x:92,h:72,slope:1.6}],rock:[130,124,110],rockDark:[88,82,74],seed:11});for(let i=0;i<14;i++)c.rect(6+i*9,84,6,3,C.green);c.outline();return c;});
obj('wulkan','Wulkan','Góry i jaskinie',104,92,'Stożkowa góra ze ściętym szczytem, z którego wypływa pomarańczowa lawa i unosi się ciemny dym.',()=>{
 const c=heightMountain(104,92,{peaks:[{x:52,h:70,slope:1.25}],rock:[110,76,62],rockDark:[70,46,40],seed:5,top:14});
 c.poly([[40,22],[64,22],[58,30],[46,30]],C.lava);c.line(52,30,46,70,C.lava,2);c.line(54,30,62,64,C.orange,2);
 c.ellipse(52,12,16,8,[70,66,74]);c.ellipse(60,5,10,5,[96,92,100]);c.outline();return c;});
obj('skalne-iglice','Skalne iglice','Góry i jaskinie',90,110,'Kilka wąskich, ostrych skalnych kolumn o różnej wysokości, jak wieże. Jasnobrązowa skała.',()=>{
 const c=new Canvas(90,110);for(const [x,w,h] of [[14,18,70],[34,24,100],[58,20,82],[74,12,56]]){c.poly([[x,106],[x+w*.3,106-h],[x+w*.6,106-h+6],[x+w,106]],[150,126,98]);c.poly([[x+w*.5,106],[x+w*.6,106-h+6],[x+w,106]],[104,84,64]);}
 c.outline();return c;});
obj('wyspa-wiszaca','Wisząca wyspa górska','Góry i jaskinie',96,100,'Latająca skała: od spodu zwężona w kolce, na wierzchu trawa i małe drzewka. Pod nią wolna przestrzeń (niebo).',()=>{
 const c=new Canvas(96,100);c.poly([[6,36],[90,36],[74,60],[58,70],[50,96],[44,70],[24,58]],[120,96,76]);c.poly([[50,36],[90,36],[74,60],[58,70],[50,96]],[84,64,50]);
 c.ellipse(48,36,42,8,C.green);for(const x of [24,48,70]){c.rect(x,18,3,14,C.brown);c.ellipse(x+1,14,8,8,shade(C.green,.8));}c.outline();return c;});
obj('gora-krysztalowa','Góra kryształowa','Góry i jaskinie',96,96,'Skalna góra, z której wyrastają duże, jasnoniebieskie i fioletowe kryształy skierowane w różne strony.',()=>{
 const c=heightMountain(96,96,{peaks:[{x:48,h:60,slope:1.1}],rock:[96,100,126],rockDark:[60,62,88],seed:9});
 for(const [x,y,h,col] of [[30,40,34,C.cyan],[48,28,48,C.purple],[66,38,32,C.cyan],[40,52,22,C.purple]]){c.poly([[x-5,y+h*.5],[x,y-h*.5],[x+5,y+h*.5]],col);c.poly([[x,y-h*.5],[x+5,y+h*.5],[x,y+h*.5]],shade(col,.75));}
 c.outline();return c;});
obj('jaskinia-ciemna','Jaskinia (ciemna)','Góry i jaskinie',96,80,'Skalna kopuła z czarnym wejściem do jaskini na środku u dołu. Szara skała, ciemne wnętrze.',()=>{const c=rockMound(96,80,C.stone,21);cave(c,48,58,30,16,[16,14,20]);c.outline();return c;});
obj('jaskinia-lodowa','Jaskinia lodowa','Góry i jaskinie',96,80,'Jaskinia w bryle lodu: jasnoniebieska, z białymi odblaskami i sopelkami nad wejściem.',()=>{const c=rockMound(96,80,C.ice,22);cave(c,48,58,28,16,[20,42,70]);for(let i=0;i<6;i++)c.poly([[36+i*5,46],[38+i*5,46],[37+i*5,52+i%3*3]],C.white);c.outline();return c;});
obj('jaskinia-lawowa','Jaskinia lawowa','Góry i jaskinie',96,80,'Czerwonobrązowa skała, z wejścia jaskini bije pomarańczowy blask, a na ziemi płynie wąski strumień lawy.',()=>{const c=rockMound(96,80,[120,70,56],23);cave(c,48,58,30,16,C.lava);c.rect(40,70,16,4,C.orange);c.outline();return c;});
obj('jaskinia-krysztalowa','Jaskinia kryształowa','Góry i jaskinie',96,80,'Jaskinia, której wejście jest obrośnięte kryształami (różowe, błękitne). Wewnątrz fioletowa poświata.',()=>{const c=rockMound(96,80,[110,104,126],24);cave(c,48,58,30,16,[48,28,80]);for(const [x,col] of [[30,C.pink],[36,C.cyan],[62,C.cyan],[68,C.pink]])c.poly([[x-3,64],[x,48],[x+3,64]],col);c.outline();return c;});
obj('tunel-skalny','Tunel w skale','Góry i jaskinie',110,80,'Pionowa ściana klifu z prostokątnym, wzmocnionym drewnem wejściem do tunelu (kopalnia, skrót).',()=>{
 const c=new Canvas(110,80);c.rect(2,6,106,72,[128,120,108]);c.rect(2,6,106,6,[150,142,128]);c.rect(2,70,106,8,[96,90,80]);
 c.rect(38,30,34,48,C.black);c.rect(34,26,5,52,C.wood);c.rect(71,26,5,52,C.wood);c.rect(34,22,42,6,shade(C.wood,1.15));c.outline();return c;});
const gate=(key,name,w,h,desc,draw)=>obj(key,name,'Bramy i wrota',w,h,desc,draw);
gate('brama-kamienna','Brama kamienna',96,96,'Dwa masywne kamienne filary z poprzeczką na górze, między nimi ciemne przejście. Szare bloki.',()=>{const c=new Canvas(96,96);c.rect(8,20,20,74,C.stone);c.rect(68,20,20,74,C.stone);c.rect(4,10,88,14,shade(C.stone,1.15));c.rect(28,24,40,70,C.black);for(let y=28;y<92;y+=12){c.rect(8,y,20,1,shade(C.stone,.7));c.rect(68,y,20,1,shade(C.stone,.7));}c.rect(8,20,20,3,shade(C.stone,1.3));c.outline();return c;});
gate('brama-drewniana','Brama drewniana (torii)',96,88,'Czerwona japońska brama typu torii: dwa słupy, wygięta górna belka i druga pod nią. Czerwień z ciemnymi końcówkami.',()=>{const c=new Canvas(96,88);c.rect(18,26,8,60,C.red);c.rect(70,26,8,60,C.red);c.poly([[4,14],[92,14],[86,24],[10,24]],C.red);c.rect(4,10,88,5,C.black);c.rect(14,32,68,5,C.red);c.outline();return c;});
gate('brama-smoka','Brama smoka',110,100,'Zielono-złota brama: dwa filary zwieńczone głowami smoków patrzącymi na boki, między nimi czerwone wrota.',()=>{const c=new Canvas(110,100);c.rect(8,30,22,68,C.green);c.rect(80,30,22,68,C.green);c.rect(30,40,50,58,C.red);c.rect(54,40,2,58,C.black);for(const x of [19,91]){c.ellipse(x,24,13,11,C.gold);c.px(x-4,22,C.black);c.px(x+4,22,C.black);c.poly([[x-8,14],[x-4,2],[x,14]],C.gold);c.poly([[x,14],[x+4,2],[x+8,14]],C.gold);}c.rect(30,32,50,8,C.gold);c.outline();return c;});
gate('brama-energii','Brama energii',88,100,'Okrągła kamienna rama stojąca pionowo, w środku wirujące niebiesko-białe światło (portal energetyczny).',()=>{const c=new Canvas(88,100);c.ellipse(44,50,40,46,C.stone);c.ellipse(44,50,31,37,C.blue);c.ellipse(44,50,22,28,C.cyan);c.ellipse(44,50,12,16,C.white);c.rect(20,92,48,6,shade(C.stone,.8));c.outline();return c;});
gate('wrota-zelazne','Wrota żelazne',90,96,'Kamienna ściana z dwuskrzydłowymi żelaznymi drzwiami z nitami i dużym zamkiem pośrodku.',()=>{const c=new Canvas(90,96);c.rect(2,8,86,86,C.stone);c.rect(16,22,58,72,C.dark);c.rect(18,24,26,70,C.steel);c.rect(46,24,26,70,C.steel);for(let y=30;y<90;y+=14)for(const x of [22,36,50,64])c.px(x,y,C.dark);c.ellipse(45,60,5,5,C.gold);c.outline();return c;});
gate('brama-zniszczona','Brama zniszczona',90,90,'Rozpadający się kamienny łuk: jedna kolumna cała, druga połamana, kawałki gruzu na ziemi, ciemny przesmyk.',()=>{const c=new Canvas(90,90);c.rect(8,14,18,74,C.stone);c.poly([[64,88],[64,44],[72,38],[82,46],[82,88]],C.stone);c.poly([[8,14],[26,6],[50,14],[44,24],[26,22]],shade(C.stone,1.1));for(let i=0;i<7;i++)c.rect(32+i*7,80+(i%2)*4,6,5,shade(C.stone,.8));c.outline();return c;});
const misc=(key,name,group,w,h,desc,draw)=>obj(key,name,group,w,h,desc,draw);
misc('ruiny-kolumn','Ruiny kolumn','Ruiny i budowle',80,80,'Trzy kolumny w różnym stanie zniszczenia (jedna pełna, jedna ułamana, jedna leżąca) na kamiennej płycie.',()=>{const c=new Canvas(80,80);c.rect(2,68,76,10,shade(C.stone,.85));c.rect(10,18,12,52,C.sand);c.rect(34,40,12,30,C.sand);c.rect(58,58,18,10,C.sand);c.rect(8,14,16,5,shade(C.sand,1.1));c.outline();return c;});
misc('wieza-obserwacyjna','Wieża obserwacyjna','Ruiny i budowle',64,110,'Wysoka drewniano-kamienna wieża z platformą i daszkiem, drabiną z boku.',()=>{const c=new Canvas(64,110);c.rect(14,40,36,68,C.stone);c.rect(8,28,48,14,C.wood);c.poly([[6,28],[32,8],[58,28]],C.red);c.rect(26,60,12,20,C.black);c.rect(52,42,3,66,C.brown);c.outline();return c;});
misc('chata-pustelnika','Chata pustelnika','Ruiny i budowle',80,72,'Mały domek z drewna, spadzisty strzechowy dach, jedno okno i drzwi, komin z dymem.',()=>{const c=new Canvas(80,72);c.rect(10,32,60,38,C.wood);c.poly([[4,34],[40,6],[76,34]],[150,120,60]);c.rect(34,46,14,24,C.brown);c.rect(16,42,10,10,C.yellow);c.rect(56,10,8,16,C.stone);c.ellipse(62,6,6,4,[200,200,200]);c.outline();return c;});
misc('namiot-wojownika','Namiot wojownika','Ruiny i budowle',80,64,'Trójkątny namiot z czerwono-białego płótna, flaga na szczycie, otwarte wejście.',()=>{const c=new Canvas(80,64);c.poly([[6,60],[40,10],[74,60]],C.red);c.poly([[40,10],[74,60],[40,60]],shade(C.red,.75));c.poly([[34,60],[40,34],[46,60]],C.black);c.line(40,10,40,0,C.brown,2);c.poly([[40,0],[52,4],[40,8]],C.yellow);c.outline();return c;});
misc('dojo-male','Małe dojo','Ruiny i budowle',112,88,'Niski budynek w stylu dalekowschodnim: biała ściana, ciemny dwuspadowy dach z podwiniętymi rogami, czerwone drzwi.',()=>{const c=new Canvas(112,88);c.rect(14,40,84,44,C.snow);c.poly([[2,44],[22,16],[90,16],[110,44]],C.navy);c.rect(44,52,24,32,C.red);c.rect(20,54,14,14,C.yellow);c.rect(78,54,14,14,C.yellow);c.outline();return c;});
misc('krater','Krater','Otoczenie',100,60,'Wklęsły krater w ziemi (owalny), ciemniejszy w środku, z wałem piachu dookoła.',()=>{const c=new Canvas(100,60);c.ellipse(50,34,46,24,C.sand);c.ellipse(50,36,36,17,shade(C.sand,.7));c.ellipse(50,38,22,10,shade(C.sand,.45));c.outline();return c;});
misc('krysztaly-ki','Kryształy energii KI','Otoczenie',64,64,'Gromada świecących żółto-niebieskich kryształów wyrastających z ziemi, delikatna poświata dookoła.',()=>{const c=new Canvas(64,64);for(const [x,y,h,col] of [[18,40,36,C.cyan],[32,34,50,C.yellow],[46,42,32,C.cyan],[26,50,22,C.yellow]]){c.poly([[x-5,y+h*.5],[x,y-h*.5],[x+5,y+h*.5]],col);c.poly([[x,y-h*.5],[x+5,y+h*.5],[x,y+h*.5]],shade(col,.7));}c.outline();return c;});
misc('posag-wojownika','Posąg wojownika','Ruiny i budowle',56,90,'Kamienny posąg wojownika w pozie bojowej, stojący na cokole. Szary kamień, bez koloru.',()=>{const c=new Canvas(56,90);c.rect(8,76,40,12,shade(C.stone,.8));c.rect(20,38,16,40,C.stone);c.ellipse(28,28,8,9,C.stone);c.poly([[20,40],[6,34],[10,46],[22,50]],C.stone);c.poly([[36,40],[50,30],[48,44],[34,50]],C.stone);for(let i=0;i<5;i++)c.poly([[20+i*3,22],[22+i*3,10],[24+i*3,22]],C.stone);c.outline();return c;});
misc('oltarz','Ołtarz','Ruiny i budowle',64,56,'Niski kamienny ołtarz na dwóch stopniach, płonący niebieski płomień na blacie.',()=>{const c=new Canvas(64,56);c.rect(4,44,56,10,shade(C.stone,.8));c.rect(10,32,44,14,C.stone);c.rect(8,28,48,6,shade(C.stone,1.2));c.poly([[26,28],[32,8],[38,28]],C.blue);c.poly([[29,28],[32,16],[35,28]],C.cyan);c.outline();return c;});
misc('szkielet-smoka','Szkielet smoka','Otoczenie',120,70,'Duży szkielet smoka leżący na boku: czaszka z rogami po lewej, żebra łukiem i ogon po prawej. Kość słoniowa.',()=>{const c=new Canvas(120,70);c.ellipse(22,38,16,12,C.snow);c.poly([[10,28],[4,12],[16,26]],C.snow);c.poly([[28,28],[34,12],[36,30]],C.snow);c.rect(18,40,4,4,C.black);for(let i=0;i<6;i++)c.line(46+i*9,36,46+i*9+4,60-Math.abs(i-3)*3,C.snow,3);c.line(40,36,110,36,C.snow,3);c.line(100,36,116,50,C.snow,2);c.outline();return c;});
misc('krag-kamieni','Krąg kamieni','Otoczenie',100,70,'Okrąg ośmiu stojących głazów dookoła płaskiej płyty z runami (świecące symbole).',()=>{const c=new Canvas(100,70);c.ellipse(50,46,32,14,shade(C.stone,.8));for(let i=0;i<8;i++){const a=i/8*6.283,x=50+Math.cos(a)*40,y=44+Math.sin(a)*20;c.poly([[x-5,y+8],[x-3,y-10],[x+4,y-8],[x+6,y+8]],C.stone);}c.ellipse(50,46,12,5,C.cyan);c.outline();return c;});
misc('oboz-ognisko','Obóz z ogniskiem','Otoczenie',64,56,'Ognisko z kamieni z płomieniem, dwa pnie do siedzenia po bokach, kocioł na trójnogu.',()=>{const c=new Canvas(64,56);c.ellipse(32,44,18,8,C.stone);c.poly([[26,44],[32,18],[38,44]],C.orange);c.poly([[29,44],[32,28],[35,44]],C.yellow);c.rect(2,38,14,8,C.wood);c.rect(48,38,14,8,C.wood);c.outline();return c;});
misc('kapsula-ladowania','Kapsuła lądowania','Otoczenie',72,72,'Okrągła, metalowa kapsuła kosmiczna wbita w ziemię: szary kadłub, przezroczyste okienko, bruzda w ziemi.',()=>{const c=new Canvas(72,72);c.ellipse(36,60,34,8,shade(C.sand,.7));c.ellipse(36,38,26,26,C.steel);c.ellipse(36,36,12,12,C.cyan);c.ellipse(30,30,4,4,C.white);c.rect(10,38,8,3,C.red);c.outline();return c;});
misc('wrak-statku','Wrak statku kosmicznego','Otoczenie',120,80,'Rozbity pojazd kosmiczny: przechylony kadłub w kształcie krążka, wystające rury, dymiące wnętrze.',()=>{const c=new Canvas(120,80);c.poly([[8,60],[20,36],[100,28],[114,56]],C.steel);c.poly([[8,60],[114,56],[96,72],[24,74]],shade(C.steel,.65));c.ellipse(60,36,16,10,C.cyan);c.line(30,36,22,10,C.grey,3);c.line(88,32,96,12,C.grey,3);c.ellipse(24,6,8,5,[110,110,116]);c.outline();return c;});

// ---------- NPC ----------
const skin={tan:C.skinTan,light:C.skinLight,dark:C.skinDark,green:C.skinGreen,blue:C.skinBlue,purple:C.skinPurple,pink:C.skinPink,grey:C.skinGrey,red:C.skinRed};
const colourPL={black:'czarny',white:'biały',grey:'szary',steel:'stalowy',brown:'brązowy',red:'czerwony',orange:'pomarańczowy',yellow:'żółty',lime:'jasnozielony',green:'zielony',teal:'morski',cyan:'błękitny',blue:'niebieski',navy:'granatowy',purple:'fioletowy',pink:'różowy',gold:'złoty',sand:'piaskowy'};
const skinPL={tan:'opalona skóra',light:'jasna skóra',dark:'ciemna skóra',green:'zielona skóra',blue:'niebieska skóra',purple:'fioletowa skóra',pink:'różowa skóra',grey:'szara skóra',red:'czerwona skóra'};
const hairPL={spiky:'kolczaste włosy',long:'długie, rozwiane włosy',bald:'łysy',mohawk:'irokez',knot:'kok na czubku głowy',short:'krótkie włosy',afro:'duża, okrągła fryzura',twin:'dwa warkocze',helmet:'hełm'};
const outfitPL={gi:'strój do walki (gi)',armor:'lekka zbroja',robe:'długa szata',suit:'obcisły kombinezon'};
const accPL={headband:'opaska na czole',scarf:'szalik',cape:'peleryna',pauldrons:'naramienniki',shades:'ciemne okulary',scar:'blizna na twarzy',horns:'rogi',antennae:'czułki',tail:'ogon',beard:'broda',eyepatch:'przepaska na oku',halo:'złota aureola nad głową'};
function fighter({sk,hs,hc,o,c1,c2,acc=[]}){
 const c=new Canvas(34,49),S=skin[sk],H=C[hc],A=C[c1],B=C[c2];
 if(acc.includes('cape'))c.poly([[9,20],[25,20],[29,46],[5,46]],shade(B,.8));
 if(acc.includes('tail'))c.line(24,36,31,40,shade(S,.8),2),c.line(31,40,32,30,shade(S,.8),2);
 if(hs==='afro')c.ellipse(17,10,10,9,H);
 if(hs==='long'||hs==='twin')c.rect(9,10,16,hs==='long'?22:6,H);
 if(o==='robe'){c.poly([[11,20],[23,20],[27,46],[7,46]],A);c.rect(15,20,4,26,B);}
 else{
  c.rect(12,35,4,10,o==='suit'?A:B);c.rect(18,35,4,10,o==='suit'?A:B);c.rect(11,44,5,4,C.black);c.rect(18,44,5,4,C.black);
  c.rect(11,20,12,14,A);
  if(o==='armor'){c.rect(13,22,8,8,C.steel);c.rect(13,22,8,1,C.white);}
  if(o==='gi'){c.line(14,20,17,26,B,1);c.line(20,20,17,26,B,1);}
  c.rect(11,31,12,3,o==='armor'?C.gold:B);
 }
 c.rect(7,20,4,12,o==='suit'?A:A);c.rect(23,20,4,12,A);c.rect(7,31,4,3,S);c.rect(23,31,4,3,S);
 if(o==='suit'){c.rect(7,31,4,3,B);c.rect(23,31,4,3,B);}
 c.ellipse(17,13,6,6.5,S);c.rect(15,18,4,3,S);
 c.rect(14,13,2,2,C.black);c.rect(19,13,2,2,C.black);c.px(14,13,C.white);c.px(19,13,C.white);c.rect(16,16,3,1,shade(S,.7));
 const hair={
  spiky:()=>c.poly([[10,12],[8,4],[13,8],[14,0],[18,7],[21,0],[22,8],[27,4],[24,12],[17,9]],H),
  long:()=>c.poly([[10,12],[11,4],[17,2],[23,4],[24,12],[17,8]],H),
  mohawk:()=>{c.poly([[14,9],[15,0],[19,0],[20,9]],H);c.rect(11,9,12,2,shade(H,.6));},
  knot:()=>{c.ellipse(17,3,4,4,H);c.poly([[11,12],[12,6],[22,6],[23,12],[17,8]],H);},
  short:()=>c.poly([[10,12],[11,5],[17,3],[23,5],[24,12],[17,8]],H),
  afro:()=>c.poly([[10,11],[12,6],[22,6],[24,11],[17,8]],shade(H,1.1)),
  twin:()=>{c.poly([[10,12],[11,5],[17,3],[23,5],[24,12],[17,8]],H);c.ellipse(7,16,3,6,H);c.ellipse(27,16,3,6,H);},
  helmet:()=>{c.poly([[10,14],[10,6],[17,2],[24,6],[24,14],[17,10]],C.steel);c.rect(10,12,14,2,C.dark);},
  bald:()=>{c.px(14,8,C.white);c.px(15,8,C.white);}
 };
 hair[hs]();
 for(const a of acc){
  if(a==='headband')c.rect(10,9,14,2,C.red);
  if(a==='scarf'){c.rect(10,19,14,3,C.red);c.rect(22,19,3,10,C.red);}
  if(a==='pauldrons'){c.rect(6,18,6,4,C.steel);c.rect(22,18,6,4,C.steel);}
  if(a==='shades')c.rect(12,12,10,3,C.black);
  if(a==='scar')c.line(20,11,21,17,C.red,1);
  if(a==='horns'){c.poly([[11,7],[9,0],[14,6]],C.white);c.poly([[23,7],[25,0],[20,6]],C.white);}
  if(a==='antennae'){c.line(14,7,11,0,S,1);c.line(20,7,23,0,S,1);c.px(11,0,C.yellow);c.px(23,0,C.yellow);}
  if(a==='beard')c.poly([[12,15],[22,15],[20,22],[14,22]],shade(H,.9));
  if(a==='eyepatch'){c.rect(13,12,4,4,C.black);c.line(10,10,24,15,C.black,1);}
  if(a==='halo')c.ellipse(17,2,6,2,C.gold);
 }
 c.outline();return c;
}
const fighters=[];
const npc=(name,sk,hs,hc,o,c1,c2,...acc)=>fighters.push({name,spec:{sk,hs,hc,o,c1,c2,acc}});
// Wojownicy: oryginalne postacie w duchu anime o sztukach walki (bez żadnych istniejących bohaterów).
npc('Wojownik Burzy','tan','spiky','black','gi','blue','orange','headband');
npc('Mistrz Płomienia','light','spiky','red','gi','red','black','scarf');
npc('Strażniczka Wiatru','light','twin','teal','suit','teal','white');
npc('Zielony Mnich','green','bald','black','robe','orange','red','antennae');
npc('Cień Pustyni','dark','mohawk','white','gi','sand','brown','scarf');
npc('Łowca Nagród','tan','short','brown','armor','grey','black','shades','pauldrons');
npc('Książę Zmierzchu','light','long','purple','armor','purple','gold','cape');
npc('Lodowy Wódz','blue','spiky','white','armor','white','navy','horns','cape');
npc('Rudy Gwardzista','light','short','orange','armor','steel','red','pauldrons');
npc('Kapitan Straży','tan','helmet','black','armor','navy','gold','pauldrons','cape');
npc('Pustelnik z Gór','light','bald','white','robe','brown','sand','beard');
npc('Staruszek Mistrz','tan','bald','white','robe','green','white','beard','headband');
npc('Młody Adept','tan','spiky','brown','gi','orange','blue','headband');
npc('Adeptka Księżyca','light','long','pink','suit','pink','white','headband');
npc('Niebieski Najemnik','tan','mohawk','blue','armor','blue','black','scar','pauldrons');
npc('Szara Eminencja','grey','bald','black','robe','grey','black','scarf');
npc('Strażnik Bramy','dark','helmet','black','armor','steel','red','pauldrons');
npc('Mrożący Zwiadowca','blue','short','white','suit','cyan','navy','scarf');
npc('Purpurowy Zabójca','purple','spiky','black','suit','purple','black','horns');
npc('Różowy Dostojnik','pink','bald','black','robe','pink','gold','antennae');
npc('Kowal Młot','tan','short','black','gi','brown','steel','beard');
npc('Kucharka Dojo','light','knot','brown','gi','white','red');
npc('Posłaniec Chmur','tan','spiky','yellow','gi','yellow','navy','scarf');
npc('Złoty Wojownik','light','spiky','yellow','gi','orange','blue','halo');
npc('Smoczy Jeździec','green','mohawk','red','armor','green','gold','tail','cape');
npc('Czerwony Brutal','red','bald','black','armor','black','gold','horns','pauldrons');
npc('Kapłanka Kryształu','light','long','white','robe','cyan','white','halo');
npc('Alchemik Kropla','light','afro','teal','robe','teal','sand','shades');
npc('Skaut Lasu','tan','short','green','suit','green','brown','headband');
npc('Pirat Kosmiczny','dark','mohawk','red','armor','red','black','eyepatch','pauldrons');
npc('Cybernetyczny Strażnik','grey','bald','black','suit','steel','red','antennae');
npc('Mistrzyni Ognia','tan','long','red','suit','orange','red','headband');
npc('Wędrowny Szermierz','tan','short','black','gi','navy','white','scar','scarf');
npc('Zbrojny Olbrzym','dark','short','black','armor','brown','steel','pauldrons','beard');
npc('Mały Uczeń','light','spiky','black','gi','orange','orange');
npc('Uczennica Dojo','tan','twin','black','gi','white','red','headband');
npc('Wojowniczka Gór','light','long','brown','armor','brown','gold','scarf','pauldrons');
npc('Król Jaskiń','grey','mohawk','white','armor','dark','purple','horns','cape');
npc('Tajemniczy Wędrowiec','light','short','black','robe','black','purple','shades','cape');
npc('Fioletowy Mag','purple','afro','white','robe','purple','gold','beard');
npc('Rycerz Księżyca','light','helmet','black','armor','white','blue','cape');
npc('Złodziej Cienia','tan','short','black','suit','black','grey','scarf');
npc('Mistrz Żółwi','tan','bald','white','robe','green','brown','shades','beard');
npc('Żołnierz Imperium','blue','short','black','armor','purple','steel','pauldrons','antennae');
npc('Czerwony Jeździec','tan','spiky','red','suit','red','white','scarf','headband');
npc('Zielona Szamanka','green','long','black','robe','lime','brown','halo');
npc('Wojownik Pustki','grey','spiky','white','suit','black','white','scar');
npc('Wielki Kucharz','tan','afro','black','gi','white','red','beard');
npc('Obrońca Wioski','tan','knot','black','gi','green','brown','headband');
npc('Ognisty Książę','red','spiky','orange','armor','orange','gold','cape','horns');
npc('Niebieski Mistrz','blue','long','navy','gi','blue','white','headband');
npc('Wojowniczka Zorzy','pink','twin','purple','suit','pink','cyan','pauldrons');
npc('Poszukiwacz Kryształów','tan','short','brown','gi','steel','brown','shades');
npc('Pilot Statku','light','short','yellow','suit','orange','steel','shades');
npc('Lekarka Polowa','light','knot','pink','robe','white','red');
npc('Ciemny Wojownik','dark','spiky','black','gi','black','red','scar','headband');
npc('Biały Smok','light','long','white','armor','white','gold','horns','cape');
npc('Mistrz Wody','blue','bald','black','gi','cyan','white','headband');
npc('Kapitan Straży Księżyca','light','mohawk','teal','armor','navy','cyan','cape','pauldrons');
npc('Wędrowna Wojowniczka','dark','long','black','gi','red','gold','scarf');

// NPC z własną rolą (nazwę zmienia się w kreatorze).
const special=[
 {key:'npc-whis-wyniesienie',file:'whis',name:'Whis',series:'Wyniesienie technik',spec:{sk:'blue',hs:'mohawk',hc:'white',o:'robe',c1:'purple',c2:'orange',acc:['halo']},desc:'Mistrz, który w misji wynosi technikę na Boską.'},
 {key:'npc-starszy-kai',file:'starszy-kai',name:'Starszy Kai',series:'Wyniesienie technik',spec:{sk:'purple',hs:'bald',hc:'white',o:'robe',c1:'navy',c2:'gold',acc:['beard','antennae']},desc:'Sędziwy mędrzec w długiej szacie, z siwą brodą; wynosi technikę na nowo.'}
];

// ---------- Grupy ludzi ----------
const groups=[];
const group=(key,name,desc,members)=>groups.push({key,name,desc,members});
group('grupa-wojownikow','Grupa wojowników','Czterech wojowników stojących ramię w ramię (dwóch z przodu, dwóch za nimi), różne fryzury i stroje, pozy bojowe.',[0,6,13,24]);
group('grupa-wiesniakow','Grupa wieśniaków','Trzech mieszkańców wioski i dziecko, stojący razem i rozmawiający: proste, wiejskie ubrania.',[20,21,34,35]);
group('grupa-uczniow-dojo','Uczniowie dojo','Pięciu uczniów w tych samych białych strojach, w dwóch rzędach, przed nimi mistrz.',[36,37,12,13,10]);
group('rada-starszych','Rada starszych','Trzech starszych mężczyzn w długich szatach, z brodami, stojących w półkolu.',[10,11,41]);
group('patrol-straznikow','Patrol strażników','Czterech strażników w zbrojach i hełmach, z naramiennikami, w równym szeregu.',[9,16,8,29]);
group('karawana-handlarzy','Karawana handlarzy','Trzy osoby podróżne z workami i plecakami, jedna prowadzi zwierzę jucznego (może być tylko zarys).',[19,22,28]);
group('banda-najemnikow','Banda najemników','Pięciu groźnie wyglądających najemników o różnych rasach (zielony, czerwony, niebieski, szary), z bronią.',[14,25,17,5,30]);
group('druzyna-bohaterow','Drużyna bohaterów','Pięciu bohaterów w pozie zwycięstwa: wojownik z przodu, obok mag, łuczniczka, silacz i uczennica.',[0,26,32,34,37]);

// ---------- Zapis ----------
const out=[];
const put=(rel,canvas,w,h)=>{
 const file=join(repo,rel);
 if(existsSync(file)&&!force)return false;
 mkdirSync(dirname(file),{recursive:true});writeFileSync(file,canvas().png());return true;
};
const catalog={props:[],npcs:[]};
const list=[];
for(const o of objects){
 const rel=ART+'/obiekty/'+o.file+'.png';
 const made=put(rel,o.draw);
 catalog.props.push({key:o.key,name:o.name,group:o.group,art:rel,width:o.w,height:o.h});
 list.push({rel,w:o.w,h:o.h,name:o.name,desc:o.desc,section:'Obiekty (kreator map → Obiekty)',made});
}
for(const s of special){
 const rel=ART+'/npc/'+s.file+'.png';
 const made=put(rel,()=>fighter(s.spec));
 catalog.npcs.push({key:s.key,name:s.name,series:s.series,art:rel,width:34,height:49});
 list.push({rel,w:34,h:49,name:s.name,desc:s.desc,section:'Postacie NPC (kreator map → NPC)',made});
}
const fighterCache=new Map();
const fig=i=>fighterCache.get(i)??(fighterCache.set(i,fighter(fighters[i].spec)),fighterCache.get(i));
const slug=s=>s.toLowerCase().replace(/[ąćęłńóśźż]/g,ch=>({ą:'a',ć:'c',ę:'e',ł:'l',ń:'n',ó:'o',ś:'s',ź:'z',ż:'z'})[ch]).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
fighters.forEach((f,i)=>{
 const rel=ART+'/npc/'+slug(f.name)+'.png',s=f.spec;
 const made=put(rel,()=>fig(i));
 catalog.npcs.push({key:'ph-npc-'+slug(f.name),name:f.name,series:'Nowi wojownicy',art:rel,width:34,height:49});
 const accessories=s.acc.map(a=>accPL[a]);
 list.push({rel,w:34,h:49,name:f.name,section:'Postacie NPC (kreator map → NPC)',made,
  desc:'Postać w pikselartowym stylu istniejących NPC, stojąca przodem: '+skinPL[s.sk]+', '+hairPL[s.hs]+(s.hs==='bald'||s.hs==='helmet'?'':' w kolorze '+colourPL[s.hc])+', '+outfitPL[s.o]+' ('+colourPL[s.c1]+' z dodatkiem koloru '+colourPL[s.c2]+')'+(accessories.length?', '+accessories.join(', '):'')+'. Wygląd w stylu wojowników z mangi o sztukach walki, ale oryginalny.'});
});
for(const g of groups){
 const n=g.members.length,rows=n>3?2:1,front=Math.ceil(n/rows),w=34+(front-1)*26+(rows>1?13:0),h=49+(rows>1?14:0);
 const rel=ART+'/grupy/'+g.key+'.png';
 const made=put(rel,()=>{
  const c=new Canvas(w,h);
  const back=g.members.slice(0,n-front),forward=g.members.slice(n-front);
  back.forEach((m,i)=>c.blit(fig(m),i*26+(rows>1?13:0)+13,0));
  forward.forEach((m,i)=>c.blit(fig(m),i*26,rows>1?14:0));
  return c;
 });
 catalog.npcs.push({key:'ph-grupa-'+g.key.replace(/^grupa-/,''),name:g.name,series:'Grupy ludzi',art:rel,width:w,height:h});
 list.push({rel,w,h,name:g.name,desc:g.desc+' Jedna grafika z całą grupą (przezroczyste tło, nogi kończą się przy dolnej krawędzi).',section:'Grupy ludzi (kreator map → NPC)',made});
}
// ---------- Przedmioty [49] ----------
const book=sign=>()=>{const c=new Canvas(96,96);c.rect(22,12,54,72,C.brown);c.rect(22,12,9,72,shade(C.brown,.6));c.rect(31,82,45,5,C.sand);
 if(sign==='seal'){c.ellipse(54,46,14,14,C.red);c.ellipse(54,46,7,7,C.gold);}else for(let i=0;i<4;i++)c.rect(42,28+i*12,24-i%2*8,5,C.cyan);c.outline();return c;};
const rewinder=()=>{const c=new Canvas(96,96);c.ellipse(48,50,32,32,C.gold);c.ellipse(48,50,25,25,C.white);c.line(48,50,48,32,C.black,4);c.line(48,50,34,58,C.black,4);c.rect(43,9,10,10,C.gold);c.outline();return c;};
for(const [file,draw,name,desc] of [
 ['ksiega-techniki',book('seal'),'Księga techniki','Stara księga z dziwnymi znakami i pieczęcią, jedna grafika dla wszystkich technik.'],
 ['ksiega-rozwoju-techniki',book('glow'),'Księga rozwoju techniki','Jak Księga techniki, ale zamiast pieczęci świecące znaki z energią.'],
 ['miniaturowy-cofacz-czasu',rewinder,'Miniaturowy cofacz czasu','Małe urządzenie cofające czas.']]){
 const rel='assets/items/'+file+'.png';
 list.push({rel,w:96,h:96,name,desc,section:'Przedmioty (księgi technik)',made:put(rel,draw,96,96)});
}
writeFileSync(join(root,'public/world-editor-extra.mjs'),
 '// Wygenerowane przez tools/generate-editor-placeholders.mjs. Katalog grafik opisano w docs/grafiki-do-zrobienia.md.\n// po podmianie plików PNG (te same nazwy i rozmiary) ten katalog zostaje bez zmian.\n'+
 'export const extraProps='+JSON.stringify(catalog.props)+';\nexport const extraNpcs='+JSON.stringify(catalog.npcs)+';\n');
const sections=[...new Set(list.map(l=>l.section))];
let md='# Grafiki kreatora map\n\nKatalog zawiera docelowe pliki PNG. Zachowujemy historyczne ścieżki i rozmiary, aby obiekty na zapisanych mapach pozostawały na miejscu. Opcja --force zastępuje ilustracje prostymi figurami.\n\n'+
'Zasady dla wszystkich plików:\n- Format PNG z przezroczystym tłem, rozmiar dokładnie jak w tabeli (px). Jeśli docelowa grafika ma inne proporcje, trzeba też poprawić `width` i `height` w `engine-v3/public/world-editor-extra.mjs`.\n'+
'- Obiekty w stylu istniejących obiektów kreatora (`assets/ui/map-editor/v46/`, `realm/`, `sagi/`): malarski pixel-art, widok z góry-przodu, miękkie cieniowanie, ciemniejsza krawędź.\n'+
'- Postacie w stylu istniejących NPC (`assets/ui/map-editor/npc/`): 34 × 49 px, pikselart, stoją przodem, stopy przy dolnej krawędzi.\n'+
'- Postacie mają przypominać wojowników z anime o sztukach walki, ale muszą być **oryginalne**: żadnych istniejących, chronionych prawem autorskim bohaterów, ich fryzur-znaków rozpoznawczych ani strojów 1:1.\n'+
'- Skrypt nie nadpisuje istniejących plików (bez `--force`), więc po wgraniu docelowych grafik można go bezpiecznie uruchomić ponownie.\n\n'+
'Razem plików: '+list.length+'.\n';
for(const s of sections){
 md+='\n## '+s+'\n\n| Plik | Rozmiar | Nazwa w kreatorze | Co ma przedstawiać |\n|---|---|---|---|\n';
 for(const l of list.filter(x=>x.section===s))md+='| `'+l.rel+'` | '+l.w+' × '+l.h+' | '+l.name+' | '+l.desc.replaceAll('|','/')+' |\n';
}
mkdirSync(join(root,'docs'),{recursive:true});
writeFileSync(join(root,'docs/grafiki-do-zrobienia.md'),md);
console.log('Obiekty '+objects.length+', NPC '+fighters.length+', grupy '+groups.length+'; zapisane nowe pliki: '+list.filter(l=>l.made).length);
