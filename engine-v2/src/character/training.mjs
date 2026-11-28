// Pure legacy body/soul training calculation. Reward is fixed at session start.
export const trainingAttributes=Object.freeze(['strength','speed','endurance','intelligence','ki']);
export const trainingHours=Object.freeze([1,2,3,4,5,6]);
export function trainingReward(attribute,hours,level,modifiers={}){
 if(!trainingAttributes.includes(attribute)||!trainingHours.includes(hours)||!Number.isSafeInteger(level)||level<1)throw Error('invalid_training');
 const {skillBase=0,smithBase=0,spirit=0,gearBase=0,chipBase=0,guild=0,skillResult=0,smithResult=0,gearResult=0}=modifiers;
 if(![skillBase,smithBase,spirit,gearBase,chipBase,guild,skillResult,smithResult,gearResult].every(Number.isFinite))throw Error('invalid_training_modifiers');
 let value=level+(trainingAttributes.indexOf(attribute)<3?2:0);
 value*=1+(skillBase+smithBase)/100;
 for(let i=1;i<hours;i++)value=Math.ceil(value*1.5);
 const reward=Math.max(1,Math.floor(value*(1+.01*(spirit+gearBase+chipBase))*(1+(guild+skillResult+smithResult+gearResult)/100)));
 if(!Number.isSafeInteger(reward))throw Error('training_reward_overflow');
 return reward;
}
