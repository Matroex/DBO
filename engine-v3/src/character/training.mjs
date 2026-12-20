// Pure legacy body/soul training calculation. Reward is fixed at session start.
export const trainingAttributes=Object.freeze(['strength','speed','endurance','intelligence','ki']);
// System zna treningi od 1 do 12 godzin; bez ulepszenia postać trenuje najwyżej baseTrainingHours (ulepszenie za Zeni odblokuje 12 h, a potem drugi trening).
export const trainingHours=Object.freeze([1,2,3,4,5,6,7,8,9,10,11,12]);
export const baseTrainingHours=6;
// hourMultiplier: ile razy wartość bazowa dolicza się za każdą godzinę ponad pierwszą (1 = bazowa + bazowa × godziny).
// Wartość bazowa = poziom × levelFactor (5) + wartość kluczowa + ewentualny dodatek ciała/ducha (domyślnie 0).
// Wartość kluczowa to najwyższa setka, którą postać osiągnęła: poziom 99 → 0, 100–199 → 100, 200–299 → 200 ... (krok 100).
export const trainingKeyStep=100;
export const trainingKeyValue=level=>Math.floor(level/trainingKeyStep)*trainingKeyStep;
export const legacyTrainingRules=Object.freeze({bodyBase:0,soulBase:0,levelFactor:5,hourMultiplier:1});
export function validateTrainingRules(r){
 if(!r||typeof r!=='object'||Array.isArray(r)||Object.keys(r).length!==4||!['bodyBase','soulBase','levelFactor','hourMultiplier'].every(k=>typeof r[k]==='number'&&Number.isFinite(r[k])&&r[k]>=0&&r[k]<=1000)||r.hourMultiplier<1)throw Error('invalid_content_definition');
 return {...r};
}
export function trainingReward(attribute,hours,level,modifiers={},rules=legacyTrainingRules){
 rules=validateTrainingRules(rules);
 if(!trainingAttributes.includes(attribute)||!trainingHours.includes(hours)||!Number.isSafeInteger(level)||level<1)throw Error('invalid_training');
 const {skillBase=0,smithBase=0,spirit=0,gearBase=0,chipBase=0,guild=0,skillResult=0,smithResult=0,gearResult=0,bootResult=0,flatBase=0}=modifiers;
 if(![skillBase,smithBase,spirit,gearBase,chipBase,guild,skillResult,smithResult,gearResult,bootResult,flatBase].every(Number.isFinite))throw Error('invalid_training_modifiers');
 let value=level*rules.levelFactor+trainingKeyValue(level)+(trainingAttributes.indexOf(attribute)<3?rules.bodyBase:rules.soulBase)+flatBase;
 value*=1+(skillBase+smithBase)/100;
 // Trening 1 h daje wartość bazową, dłuższy: bazowa + bazowa × godziny (10 → 1 h: 10, 2 h: 30, 3 h: 40, 4 h: 50, ...).
 if(hours>1)value=Math.ceil(value*(1+hours*rules.hourMultiplier));
 const subtotal=Math.max(1,Math.floor(value*(1+.01*(spirit+gearBase+chipBase))*(1+(guild+skillResult+smithResult+gearResult)/100)));
 const reward=subtotal+Math.floor(subtotal*bootResult/100);
 if(!Number.isSafeInteger(reward))throw Error('training_reward_overflow');
 return reward;
}
