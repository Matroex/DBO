export interface ExperienceRules {maxLevel:number;firstEnd:number;secondEnd:number;thirdEnd:number;firstStep:number;secondBase:number;secondStep:number;thirdBase:number;thirdStep:number;exponentialBase:number;exponentialGrowth:number;mobPenaltyLevel?:number;mobPenaltyMultiplier?:number}
// Tyle cyfr mieszczą kolumny EXP (numeric(1000,0), migracja 219).
const maxExperienceDigits=999;
const curveDigits=(r:ExperienceRules,level:number)=>Math.log10(r.exponentialBase)+(level-r.thirdEnd)*Math.log10(r.exponentialGrowth);
export const legacyExperienceRules:ExperienceRules={maxLevel:500,firstEnd:50,secondEnd:100,thirdEnd:200,firstStep:1000,secondBase:50000,secondStep:2000,thirdBase:150000,thirdStep:5000,exponentialBase:650000,exponentialGrowth:1.05};
export function requiredExperience(r:ExperienceRules,level:number):bigint{
 if(!Number.isSafeInteger(level)||level<1)throw Error('Invalid level');
 if(level>=r.maxLevel)return 0n;
 const n=level<=r.firstEnd?level*r.firstStep:level<=r.secondEnd?r.secondBase+(level-r.firstEnd)*r.secondStep:level<=r.thirdEnd?r.thirdBase+(level-r.secondEnd)*r.thirdStep:Math.ceil(r.exponentialBase*Math.pow(r.exponentialGrowth,level-r.thirdEnd));
 if(Number.isSafeInteger(n)&&n>0)return BigInt(n);
 // Powyżej 2^53 (nawet poza zakresem number) składamy liczbę z logarytmu: 15 cyfr dokładnych, dalej zera.
 const digits=level>r.thirdEnd?curveDigits(r,level):NaN,exponent=Math.floor(digits);
 if(!(exponent>=15&&digits<maxExperienceDigits))throw Error('Invalid experience threshold');
 return BigInt(Math.round(10**(digits-exponent)*1e15))*10n**BigInt(exponent-15);
}

export function validateExperienceRules(input:unknown):ExperienceRules{
 if(!input||typeof input!=='object')throw Error('Invalid experience rules');
 const v=input as Record<string,unknown>;
 const read=(k:keyof ExperienceRules)=>{const n=v[k];if(typeof n!=='number'||!Number.isFinite(n)||n<=0||(k!=='exponentialGrowth'&&k!=='mobPenaltyMultiplier'&&!Number.isSafeInteger(n)))throw Error('Invalid experience rule '+k);return n;};
 const r={maxLevel:read('maxLevel'),firstEnd:read('firstEnd'),secondEnd:read('secondEnd'),thirdEnd:read('thirdEnd'),firstStep:read('firstStep'),secondBase:read('secondBase'),secondStep:read('secondStep'),thirdBase:read('thirdBase'),thirdStep:read('thirdStep'),exponentialBase:read('exponentialBase'),exponentialGrowth:read('exponentialGrowth'),
  // Rewizje sprzed migracji 219 nie mają kary za mobów od progu.
  ...(v.mobPenaltyLevel===undefined?{}:{mobPenaltyLevel:read('mobPenaltyLevel'),mobPenaltyMultiplier:read('mobPenaltyMultiplier')})};
 if(r.maxLevel>1_000_000||(r.mobPenaltyMultiplier??1)>10||r.firstEnd>r.secondEnd||r.secondEnd>r.thirdEnd||r.exponentialGrowth<1)throw Error('Invalid experience curve');
 // Progi rosną w obrębie przedziału, więc wystarczy sprawdzić jego koniec (bez pętli po milionie poziomów).
 for(const end of [r.firstEnd,r.secondEnd,r.thirdEnd,r.maxLevel-1]){const l=Math.min(end,r.maxLevel-1);if(l>=1)requiredExperience(r,l);}
 return r;
}
// Od progu poziomu postaci mob i boss dają mniej EXP (niezależnie od różnicy poziomów).
export function mobPenaltyExperience(r:ExperienceRules|undefined,playerLevel:number,xp:bigint){
 if(r?.mobPenaltyLevel===undefined||playerLevel<r.mobPenaltyLevel||xp<=0n)return xp;
 const reduced=xp*BigInt(Math.round((r.mobPenaltyMultiplier??1)*10000))/10000n;
 return reduced>0n?reduced:1n;
}
// Read-only view: publication of a new curve must not mutate character progression.
export function experienceProgress(r:ExperienceRules,level:number,experience:bigint){
 if(experience<0n)throw Error('Invalid progression state');
 const required=requiredExperience(r,level),capped=level>=r.maxLevel;
 const remaining=capped||experience>=required?0n:required-experience;
 return {required:required.toString(),remaining:remaining.toString(),maxLevel:r.maxLevel,capped,pendingLevelUp:!capped&&experience>=required};
}
export function gainExperience(r:ExperienceRules,level:number,experience:bigint,amount:bigint){
 if(!Number.isSafeInteger(level)||level<1||experience<0n||amount<0n)throw Error('Invalid progression state');
 if(level>=r.maxLevel)return {level,experience:0n,accepted:0n};
 if(experience>=requiredExperience(r,level))throw Error('Invalid stored experience');
 let remaining=amount;
 while(remaining>0n&&level<r.maxLevel){
 const room=requiredExperience(r,level)-experience;
 if(remaining<room){experience+=remaining;remaining=0n;break;}
 remaining-=room;experience=0n;level++;
 }
 return {level,experience,accepted:amount-remaining};
}
// [T-008] EXP z mnożnikiem zależnym od poziomu (ściana, premie za odrodzenia), w milionowych.
// Ułamek nie przepada: z prawdopodobieństwem równym reszcie dochodzi 1 EXP, więc średnia jest dokładna.
export function scaledExperience(r:ExperienceRules,level:number,experience:bigint,amount:bigint,ppm:(level:number)=>number,random:()=>number){
 if(!Number.isSafeInteger(level)||level<1||experience<0n||amount<0n)throw Error('Invalid progression state');
 // Nazbierany EXP po zmianie krzywej rozliczamy najpierw, już bez mnożnika.
 if(level<r.maxLevel&&experience>=requiredExperience(r,level))({level,experience}=reconcileExperience(r,level,experience,0n));
 let remaining=amount,accepted=0n;
 while(remaining>0n&&level<r.maxLevel){
  const factor=BigInt(ppm(level)),value=remaining*factor,need=requiredExperience(r,level),room=need-experience;
  if(value<room*1000000n){
   const gained=value/1000000n+(random()*1e6<Number(value%1000000n)?1n:0n);
   accepted+=gained;experience+=gained;
   if(experience>=need){experience=0n;level++;}
   break;
  }
  accepted+=room;experience=0n;level++;
  remaining-=(room*1000000n+factor-1n)/factor;
 }
 return {level,experience:level>=r.maxLevel?0n:experience,accepted};
}
export function reconcileExperience(r:ExperienceRules,level:number,experience:bigint,amount:bigint){
 if(!Number.isSafeInteger(level)||level<1||experience<0n||amount<0n)throw Error('Invalid progression state');
 if(level>=r.maxLevel)return {level,experience,accepted:0n};
 if(experience<requiredExperience(r,level))return gainExperience(r,level,experience,amount);
 // Banked XP is consumed first under a changed curve; retain any remainder at the cap.
 let bank=experience,remaining=amount;
 while(level<r.maxLevel){
  const need=requiredExperience(r,level);
  if(bank>=need){bank-=need;level++;continue;}
  const room=need-bank;
  if(remaining<room){bank+=remaining;remaining=0n;break;}
  remaining-=room;bank=0n;level++;
 }
 return {level,experience:bank,accepted:amount-remaining};
}
export function mobExperience(mobLevel:number,playerLevel:number,quality:1|2|3){
 if(!Number.isSafeInteger(mobLevel)||mobLevel<1||!Number.isSafeInteger(playerLevel)||playerLevel<1||![1,2,3].includes(quality))throw Error('Invalid mob experience input');
 const diff=mobLevel-playerLevel;
 const multiplier=diff>=10?1.2:diff>=1?1.1:diff===0?1:diff<=-5?.01:1+diff*.1;
 return Math.max(1,Math.ceil((50*quality+mobLevel)*multiplier));
}
