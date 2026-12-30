// Minigry na planecie Kaio. Serwer i przeglądarka liczą to samo z tych samych wejść (krok 40 ms jak w wieży),
// dlatego tylko + - * / (bez funkcji trygonometrycznych, których wynik zależy od silnika).
// Pozycja: s = łuk po powierzchni (px), h = wysokość nad nią. Wejście: 1 skok, 2 w lewo, 4 w prawo, 8 młotek.
export const KAIO_RADIUS=100,KAIO_AROUND=628,KAIO_TICKS_PER_SECOND=25,KAIO_SWING_TICKS=8;
export const kaioKinds=['catch-monkey','hit-grasshopper'];
const HERO_SPEED=4,JUMP=6.2,GRAVITY=.55;
const wrap=s=>((s%KAIO_AROUND)+KAIO_AROUND)%KAIO_AROUND;
// Najkrótsza droga po obwodzie od a do b, ze znakiem.
export const kaioDelta=(a,b)=>wrap(b-a+KAIO_AROUND/2)-KAIO_AROUND/2;
const next=seed=>seed*48271%2147483647;

export function initialKaioState(kind,{seconds,speed},seed){
 if(!kaioKinds.includes(kind))throw Error('quest_step_unsupported');
 return {kind,tick:0,limit:seconds*KAIO_TICKS_PER_SECOND,speed,seed:seed%2147483646+1,cleared:false,over:false,
  hero:{s:0,h:0,vy:0,face:1,swing:0,cool:0,held:false},
  prey:{s:KAIO_AROUND/2,h:kind==='hit-grasshopper'?40:0,vy:0,dir:1,face:1,timer:30,rest:0,leap:0,goal:40}};
}

export function advanceKaio(state,input){
 if(!Number.isInteger(input)||input<0||input>15)throw Error('invalid_climb_input');
 if(state.cleared)return state;
 // Po czasie tick dalej rośnie (kolejka wejść klienta się zgadza), ale nic się już nie rusza.
 if(state.over)return {...state,tick:state.tick+1};
 const hero={...state.hero},prey={...state.prey};let seed=state.seed;
 const random=(min,max)=>{seed=next(seed);return min+seed%(max-min+1);};
 const move=Number(!!(input&4))-Number(!!(input&2));
 if(move){hero.s=wrap(hero.s+move*HERO_SPEED);hero.face=move;}
 if(input&1&&hero.h===0)hero.vy=JUMP;
 if(hero.vy||hero.h){hero.h+=hero.vy;hero.vy-=GRAVITY;if(hero.h<=0){hero.h=0;hero.vy=0;}}
 if(state.kind==='catch-monkey')monkey(hero,prey,state.speed/100,random);
 else grasshopper(hero,prey,state.speed/100,random);
 let cleared;
 if(state.kind==='catch-monkey')cleared=Math.abs(kaioDelta(hero.s,prey.s))<18&&Math.abs(prey.h-hero.h)<26;
 else{
  const pressed=!!(input&8);
  if(hero.cool)hero.cool--;
  if(hero.swing)hero.swing--;
  // Tylko nowe naciśnięcie: trzymany przycisk nie młóci.
  if(pressed&&!hero.held&&!hero.cool){hero.swing=KAIO_SWING_TICKS;hero.cool=14;}
  hero.held=pressed;
  const ahead=kaioDelta(hero.s,prey.s)*hero.face,above=prey.h-hero.h;
  cleared=hero.swing>0&&hero.swing<=6&&ahead>-6&&ahead<36&&above>-12&&above<42;
 }
 const tick=state.tick+1;
 return {...state,tick,seed,hero,prey,cleared,over:!cleared&&tick>=state.limit};
}

// Ucieka od gracza, co chwilę przystaje, a dogoniona przeskakuje mu nad głową.
function monkey(hero,m,pace,random){
 // 100% = trochę wolniej niż gracz (3.6 przy 4), 150% = trochę szybciej: wtedy łapie się ją na postoju albo w skoku.
 const d=kaioDelta(hero.s,m.s),away=d<0?-1:1,run=2.4+1.2*pace;
 if(m.leap)m.leap--;
 if(m.h||m.vy){
  m.s=wrap(m.s+m.dir*run*1.5);m.h+=m.vy;m.vy-=GRAVITY;
  if(m.h<=0){m.h=0;m.vy=0;}
  return;
 }
 if(m.rest){m.rest--;m.face=-away;return;}
 if(--m.timer<=0){m.rest=random(14,24);m.timer=random(45,90);return;}
 if(Math.abs(d)<46&&!m.leap){
  m.leap=random(60,110);
  if(random(0,2)){m.dir=m.face=-away;m.vy=7.4;m.h=.1;return;}
 }
 // Na drugiej stronie planety nie ma już dokąd uciekać.
 if(Math.abs(d)>KAIO_AROUND/2-24){m.face=-away;return;}
 m.dir=m.face=away;m.s=wrap(m.s+away*run);
}

// Lata, co chwilę zmienia wysokość i kierunek, czasem odskakuje od młotka.
function grasshopper(hero,g,pace,random){
 const d=kaioDelta(hero.s,g.s);
 if(g.leap)g.leap--;
 if(--g.timer<=0){g.timer=random(20,55);g.dir=random(0,1)?1:-1;g.goal=random(14,70);g.rest=random(0,3)?0:random(12,22);}
 if(Math.abs(d)<52&&!g.leap){g.leap=random(45,90);if(random(0,1)){g.dir=d<0?-1:1;g.goal=random(36,70);g.rest=0;g.timer=random(14,26);}}
 if(g.rest)g.rest--;
 else{g.s=wrap(g.s+g.dir*3.2*pace);g.face=g.dir;}
 g.h+=Math.max(-2*pace,Math.min(2*pace,g.goal-g.h));
}
