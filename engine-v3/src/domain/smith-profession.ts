// Legacy profession ranks require 10 × the current level to advance.
type ExperienceReward = readonly [success: number, failure: number];
export interface SmithProfessionRules {
 maxLevel:number; experiencePerLevel:number;
 trainingResultCheckpoint?:{level:number;chance:number};
 smithDropCheckpoint?:{level:number;chance:number};
 trainingBaseCheckpoint?:{level:number;chance:number};
 upgradeCheckpoint:{level:number;chance:number};
 qualityCheckpoint:{level:number;chance:number};
 experienceCheckpoint:{level:number;bonus:number};
 rewardBandLevels:readonly number[];
 craftExperience:readonly Readonly<Partial<Record<number,ExperienceReward>>>[];
 qualityExperience:readonly (readonly ExperienceReward[])[];
}
export const smithProfessionV1:SmithProfessionRules = {
  maxLevel: 30,
  experiencePerLevel: 10,
  trainingResultCheckpoint:{level:5,chance:5},
  smithDropCheckpoint:{level:10,chance:1},
  trainingBaseCheckpoint:{level:25,chance:5},
  upgradeCheckpoint: {level: 20, chance: 10},
  qualityCheckpoint: {level: 30, chance: 10},
  experienceCheckpoint: {level: 15, bonus: 2},
  rewardBandLevels: [10,20],
  craftExperience: [
    {1:[2,1],100:[3,1],250:[4,2],500:[6,3]},
    {1:[1,0],100:[2,1],250:[3,1],500:[5,2]},
    {1:[0,0],100:[1,0],250:[2,1],500:[4,2]}
  ] as readonly Readonly<Partial<Record<number,ExperienceReward>>>[],
  qualityExperience: [
    [[4,2],[6,4],[8,6],[10,8]],
    [[2,0],[4,2],[6,4],[10,8]],
    [[1,0],[2,0],[5,2],[10,8]]
  ] as const
} as const;

export type SmithProfessionAttempt =
  | {kind: 'craft'; tier: number; success: boolean}
  | {kind: 'quality'; tier: 0|1|2|3; success: boolean};

export const smithMaxExperience=(rules:SmithProfessionRules)=>rules.experiencePerLevel*rules.maxLevel*(rules.maxLevel-1)/2;
export function validateSmithProfessionRules(value:unknown):SmithProfessionRules{
 const r=value as SmithProfessionRules;
 const int=(v:number,min:number,max:number)=>Number.isInteger(v)&&v>=min&&v<=max;
 const pair=(v:unknown)=>Array.isArray(v)&&v.length===2&&v.every(n=>int(n,0,10000));
 const checkpoint=(v:{level:number;chance:number})=>v&&int(v.level,1,r.maxLevel)&&Number.isFinite(v.chance)&&v.chance>=0&&v.chance<=100;
 if(!r||!int(r.maxLevel,1,100)||!int(r.experiencePerLevel,1,10000)||![r.trainingResultCheckpoint,r.smithDropCheckpoint,r.trainingBaseCheckpoint].every(v=>v===undefined||checkpoint(v))||!checkpoint(r.upgradeCheckpoint)||!checkpoint(r.qualityCheckpoint)||!r.experienceCheckpoint||!int(r.experienceCheckpoint.level,1,r.maxLevel)||!int(r.experienceCheckpoint.bonus,0,10000)||!Array.isArray(r.rewardBandLevels)||r.rewardBandLevels.length!==2||!r.rewardBandLevels.every(n=>int(n,1,r.maxLevel))||r.rewardBandLevels[0]!>=r.rewardBandLevels[1]!||!Array.isArray(r.craftExperience)||r.craftExperience.length!==3||!r.craftExperience.every(b=>b&&[1,100,250,500].every(t=>pair(b[t])))||!Array.isArray(r.qualityExperience)||r.qualityExperience.length!==3||!r.qualityExperience.every(b=>Array.isArray(b)&&b.length===4&&b.every(pair)))throw Error('invalid_content_definition');
 return r;
}

const checkpointBonus=(level:number,c:{level:number;chance:number})=>level>=c.level?c.chance:0;
export function smithProfessionProgress(total: number,rules:SmithProfessionRules=smithProfessionV1) {
  const {maxLevel, experiencePerLevel, upgradeCheckpoint} = rules;
  if (!Number.isSafeInteger(total) || total < 0 || total > 2147483647) throw Error('Invalid smith experience');
  let level = 1;
  let experience = total;
  while (level < maxLevel && experience >= level * experiencePerLevel) {
    experience -= level * experiencePerLevel;
    level++;
  }
  return {
    total, level, experience,
    needed: level === maxLevel ? 0 : level * experiencePerLevel,
    upgradeBonus: level >= upgradeCheckpoint.level ? upgradeCheckpoint.chance : 0,
    trainingResultBonus: checkpointBonus(level,rules.trainingResultCheckpoint??smithProfessionV1.trainingResultCheckpoint!),
    smithDropBonus: checkpointBonus(level,rules.smithDropCheckpoint??smithProfessionV1.smithDropCheckpoint!),
    trainingBaseBonus: checkpointBonus(level,rules.trainingBaseCheckpoint??smithProfessionV1.trainingBaseCheckpoint!)
  };
}

export function smithProfessionExperience(total: number, attempt: SmithProfessionAttempt,rules:SmithProfessionRules=smithProfessionV1) {
  const {level} = smithProfessionProgress(total,rules);
  const {kind,tier,success} = attempt;
  if ((kind !== 'craft' && kind !== 'quality') || !Number.isSafeInteger(tier) ||
      tier < (kind === 'craft' ? 1 : 0) || (kind === 'quality' && tier > 3) || typeof success !== 'boolean') {
    throw Error('Invalid smith attempt');
  }
  const {craftExperience,qualityExperience,experienceCheckpoint,rewardBandLevels} = rules;
  const [middle,upper] = rewardBandLevels;
  const band = level < middle! ? 0 : level < upper! ? 1 : 2;
  const reward = kind === 'craft' ? craftExperience[band]?.[tier] : qualityExperience[band]?.[tier];
  const base = reward?.[success ? 0 : 1] ?? 0;
  const bonus = base > 0 && level >= experienceCheckpoint.level ? experienceCheckpoint.bonus : 0;
  const gained = Math.max(0,Math.min(smithMaxExperience(rules) - total,base + bonus));
  return {gained,progress:smithProfessionProgress(total + gained,rules)};
}
