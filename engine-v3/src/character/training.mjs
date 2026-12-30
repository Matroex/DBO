// Pure legacy body/soul training calculation. Reward is fixed at session start.
export const trainingAttributes=Object.freeze(['strength','speed','endurance','intelligence','ki']);
// System zna treningi od 1 do 12 godzin; bez ulepszenia postać trenuje najwyżej baseTrainingHours (ulepszenie za Zeni odblokuje 12 h, a potem drugi trening).
export const trainingHours=Object.freeze([1,2,3,4,5,6,7,8,9,10,11,12]);
export const baseTrainingHours=6;
// hourMultiplier to mnożnik każdej godziny po pierwszej: h godzin daje bazowa × (1 + hourMultiplier × (h − 1)), przy 1,1 to 110% bazy za godzinę.
// Wartość bazowa = poziom × levelFactor (5) + wartość kluczowa + ewentualny dodatek ciała/ducha (domyślnie 0).
// Wartość kluczowa to 50 za każde pełne 25 poziomów: poziom 24 → 0, 25–49 → 50, 100 → 200.
export const trainingKeyStep=25;
export const trainingKeyBonus=50;
export const trainingKeyValue=level=>Math.floor(level/trainingKeyStep)*trainingKeyBonus;
export const legacyTrainingRules=Object.freeze({bodyBase:0,soulBase:0,levelFactor:5,hourMultiplier:1.1});
export function validateTrainingRules(r){
 if(!r||typeof r!=='object'||Array.isArray(r)||Object.keys(r).length!==4||!['bodyBase','soulBase','levelFactor','hourMultiplier'].every(k=>typeof r[k]==='number'&&Number.isFinite(r[k])&&r[k]>=0&&r[k]<=1000)||r.hourMultiplier<1)throw Error('invalid_content_definition');
 return {...r};
}
export function trainingReward(attribute,hours,level,modifiers={},rules=legacyTrainingRules){
 rules=validateTrainingRules(rules);
 if(!trainingAttributes.includes(attribute)||!trainingHours.includes(hours)||!Number.isSafeInteger(level)||level<1)throw Error('invalid_training');
 const {skillBase=0,smithBase=0,spirit=0,gearBase=0,chipBase=0,guild=0,skillResult=0,smithResult=0,gearResult=0,bootResult=0,flatBase=0,kiTrainingPct=0,enduranceTrainingPct=0,strengthTrainingPct=0,speedTrainingPct=0,intTrainingPct=0,orbAttribute=null}=modifiers;
 if(![skillBase,smithBase,spirit,gearBase,chipBase,guild,skillResult,smithResult,gearResult,bootResult,flatBase,kiTrainingPct,enduranceTrainingPct,strengthTrainingPct,speedTrainingPct,intTrainingPct].every(Number.isFinite))throw Error('invalid_training_modifiers');
 let value=level*rules.levelFactor+trainingKeyValue(level)+(trainingAttributes.indexOf(attribute)<3?rules.bodyBase:rules.soulBase)+flatBase;
 // Kula Energii KI: +20% do wartości bazowej treningu swojego atrybutu.
 value*=1+(skillBase+smithBase+(orbAttribute===attribute?20:0))/100;
 // 1e-9: błąd zmiennoprzecinkowy (4800.000000000001) nie może podbić zaokrąglenia w górę.
 if(hours>1)value=Math.ceil(value*(1+rules.hourMultiplier*(hours-1))-1e-9);
 const subtotal=Math.max(1,Math.floor(value*(1+.01*(spirit+gearBase+chipBase))*(1+(guild+skillResult+smithResult+gearResult)/100)));
 // [T-009][T-011][T-012][T-013][T-014] Węzeł 14 każdej ścieżki: mocniejszy tylko trening jej statystyki.
 const nodePct={ki:kiTrainingPct,endurance:enduranceTrainingPct,strength:strengthTrainingPct,speed:speedTrainingPct,intelligence:intTrainingPct}[attribute]??0;
 const reward=subtotal+Math.floor(subtotal*bootResult/100)+Math.floor(subtotal*nodePct/100);
 if(!Number.isSafeInteger(reward))throw Error('training_reward_overflow');
 return reward;
}
