// Łowca głów: wspólna pula daily questów i lista NPC. Plik czyta też kreator w przeglądarce.
export const questTypes=Object.freeze(['kills','boss','deliver','training','pvp']);
export const rewardTypes=Object.freeze(['gold','dragon-coins','premium','exp','item']);
export const defaultGreeting='Witaj, mam dla ciebie zlecenia na dziś. Wybierz, czym chcesz się zająć. Nowe zadania pojawiają się o północy.';
// W nazwie guzika {x} zamienia się na wymaganą liczbę.
const quest=(id,button,type,count,story,pool=[])=>({id,button,type,count,story,pool,rewards:[]});
export const emptyHunterRules=()=>({hunters:[],quests:[
 quest('lowca-nagrod','Łowca nagród: Pokonaj {x} potworów','kills',20,'Te potwory dają się we znaki okolicy. Zrób z nimi porządek.'),
 quest('lowca-przygod','Łowca przygód: Pokonaj bossa','boss',1,'Słyszałem, że pewien boss znów się panoszy. Pokonaj go.'),
 quest('poszukiwacz','Poszukiwacz: Oddaj {x} rzeczy','deliver',1,'Potrzebuję kilku rzeczy. Przynieś mi je.',[{itemId:'dragon-ball-dust',quantity:10}]),
 quest('mistrz-treningu','Mistrz treningu: Trenuj {x} godzin','training',6,'Siła sama nie przyjdzie. Trenuj!'),
 quest('lowca-glow','Łowca głów: Wygraj {x} pojedynków PvP','pvp',10,'Pokaż, że jesteś lepszy od innych wojowników.')]});

const record=x=>x&&typeof x==='object'&&!Array.isArray(x);
const need=ok=>{if(!ok)throw Error('invalid_hunter_rules');};
const keys=(x,count)=>need(record(x)&&Object.keys(x).length===count);
const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const id=v=>typeof v==='string'&&/^[a-z0-9-]{1,64}$/.test(v);
const itemId=v=>typeof v==='string'&&/^[a-z0-9][a-z0-9_.:-]{0,127}$/.test(v);
const text=(v,min,max)=>typeof v==='string'&&v.trim().length>=min&&v.length<=max;
const list=(v,max,key,check)=>{need(Array.isArray(v)&&v.length<=max);v.forEach(check);if(key)need(new Set(v.map(x=>x[key])).size===v.length);};

export function validateHunterRules(data){
 keys(data,2);
 list(data.hunters,200,'id',h=>{keys(h,3);need(id(h.id)&&text(h.name,1,80)&&text(h.greeting,0,500));});
 list(data.quests,50,'id',q=>{
  keys(q,7);
  need(id(q.id)&&text(q.button,1,80)&&questTypes.includes(q.type)&&int(q.count,1,100000)&&text(q.story,0,1000));
  list(q.pool,500,'itemId',p=>{keys(p,2);need(itemId(p.itemId)&&int(p.quantity,1,10000));});
  list(q.rewards,20,null,r=>{keys(r,3);need(rewardTypes.includes(r.type)&&int(r.amount,1,1000000000)&&(r.type==='item'?itemId(r.item):r.item===null));});
 });
 return structuredClone(data);
}
