// Liczby z opisu użytkownika: ulepszenia kwatery (za Punkty Gildyjne), bonusy do północy (za Punkty Rozwoju Kwatery) i ich efekty.
const five=first=>[1,10,100,1000,10000].map(m=>first*m);
export const hqUpgrades=Object.freeze([
 {key:'workers',name:'Robotnicy',text:'+1 punkt gildyjny za członka gildii pokonanego w kwaterze',costs:five(500)},
 {key:'quarters',name:'Kwatery mieszkalne',text:'+5% do wartości pomocy treningowej',costs:five(1000)},
 {key:'bank',name:'Bank',text:'-5% kosztu obiektów',costs:five(10000)},
 {key:'shops',name:'Sklepy',text:'+1% zdrowia przywracanego przez czerwone fasolki',costs:five(100)},
 {key:'soldiers',name:'Żołnierze',text:'+10% bazowej wartości treningu rozpoczętego w kwaterze',costs:five(10000)},
 {key:'barracks',name:'Siedziba Wojska',text:'+10% mocy Zenkai Boosta z wojen',costs:[5000,50000,500000,5000000,500000000]},
 {key:'challenge',name:'Wyzwanie',text:'Odblokowuje bossa gildyjnego; nagroda rośnie o 10 000 punktów i 10 Zeni',costs:[500,5000,50000,500000,50000000]},
 {key:'voyages',name:'Podróże planetarne',text:'Odblokowuje zdobywanie planet i daje +1 Zeni z każdej planety',costs:[50000]},
 {key:'dungeon',name:'Dungeon',text:'Odblokowuje dungeon gildyjny; +20% szansy na udaną wyprawę',costs:five(500)},
 {key:'patrol',name:'Kosmiczny Patrol',text:'+1 do limitu kontrolowanych planet',costs:five(100)},
 {key:'efficiency',name:'Wydajność',text:'+10% czasu działania efektów czasowych (np. fasolek)',costs:[5000,50000,500000,5000000,500000000]},
 {key:'defender',name:'Obrońca',text:'Broni naszych planet, gdy nikogo na nich nie ma (statystyki ×5 za poziom)',costs:five(100)}
]);
export const upgradeByKey=new Map(hqUpgrades.map(u=>[u.key,u]));
export const hqBuffs=Object.freeze([
 {label:'5% do bazowej wartości treningu',cost:100,effect:{trainingPct:5}},
 {label:'100% do zdobywanego Zenkai Boosta z wojen',cost:200,effect:{zenkaiPct:100}},
 {label:'50% do szansy na drop przedmiotów',cost:400,effect:{dropPct:50}},
 {label:'100% do zdobywanego doświadczenia',cost:800,effect:{expPct:100}},
 {label:'10% do bazowej wartości treningu',cost:1600,effect:{trainingPct:10}},
 {label:'100% do szansy na drop miniaturowych smoczych kul',cost:3200,effect:{miniPct:100}}
]);
// Drugi koszt od 3. poziomu (Punkty Rozwoju Kwatery) i wymagany poziom gildii: 2. poziom od 10., 3. od 20. itd.
export const quartersCost=level=>level<3?0:level===3?10000:100000;
export const requiredGuildLevel=level=>Math.max(1,(level-1)*10);
export const discounted=(cost,bankLevel)=>Math.floor(cost*(100-5*bankLevel)/100);
export const challengeReward=level=>({points:30000+10000*(level-1),zeni:30+10*(level-1)});
export const dungeonReward=Object.freeze({quarters:3000,planet:200});
export const guildBossBase=Object.freeze({strength:50000,speed:100000,endurance:200000,intelligence:400000,ki:500000,attack:25000,defense:500000,hp:1000000,maxKi:500000});
export const planetGuardBase=Object.freeze({strength:10000,speed:20000,endurance:30000,intelligence:20000,ki:10000,attack:1000,defense:2000,hp:50000,maxKi:10000});

// Wszystko, co kwatera zmienia w grze, z poziomów ulepszeń i liczby włączonych dziś bonusów.
export function hqEffects(upgrades={},activeBuffs=0){
 const level=key=>Math.max(0,Math.min(upgradeByKey.get(key).costs.length,Number(upgrades?.[key])||0));
 const out={trainingPct:0,zenkaiPct:10*level('barracks'),dropPct:0,expPct:0,miniPct:0,
  guildPointsBonus:level('workers'),redHealBonus:level('shops'),timePct:10*level('efficiency'),soldiersPct:10*level('soldiers'),
  supportPct:10*(100+5*level('quarters'))/100, // „Kwatery mieszkalne”: +5% do siły wsparcia na poziom
  voyages:level('voyages'),extraPlanets:level('patrol'),defenderLevel:level('defender')};
 for(const buff of hqBuffs.slice(0,Math.max(0,Number(activeBuffs)||0)))for(const [key,value] of Object.entries(buff.effect))out[key]+=value;
 return out;
}
export const warsawToday="(clock_timestamp() AT TIME ZONE 'Europe/Warsaw')::date";
