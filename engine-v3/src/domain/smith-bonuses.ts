import {characterBonus,readBonus,type BonusMap} from './equipment-bonuses.js';
import type {ItemScalingRules} from './item-scaling.js';
import {resolveSignBonuses} from './signs.js';

const chanceKey='upgradeChancePct';
const discountKey='upgradeMaterialDiscount';
const qualityKey='qualityChancePct';
interface EquippedSmithItem {
  id: string;
  category?: unknown;
  level: number;
  base: BonusMap;
  plans?: unknown;
  lost?: unknown;
  reinforced?: boolean;
}

export function resolveSmithBonuses(
  scaling: ItemScalingRules,
  signs: Readonly<Record<string,unknown>>,
  character: BonusMap,
  equipment: readonly EquippedSmithItem[]
) {
  const worn = equipment.map(item => {
    const sign = Object.hasOwn(signs,item.id) ? resolveSignBonuses(scaling,signs[item.id],item.level,item) : {};
    const bonuses = {...item.base,...sign};
    if (Array.isArray(item.plans)) {
      const seen=new Set<string>();
      const limit=item.reinforced?3:4;
      for (const roll of item.plans as unknown[]) {
        if (seen.size===limit) break;
        if (!Array.isArray(roll)) continue;
        const [key,value]=roll;
        if (typeof key!=='string'||typeof value!=='number'||!Number.isFinite(value)||seen.has(key)) continue;
        const max=key===chanceKey?10:key===qualityKey?5:key===discountKey?1:undefined;
        if (max!==undefined) {
          if (!Number.isInteger(value)||value<1||value>max) continue;
          bonuses[key]=(readBonus(bonuses,[key])??0)+value;
        }
        seen.add(key);
      }
    }
    // Bonusy 5-7 (Zagubiony Zwój wzmocnienia): szansa na ulepszenie ma tam stałą wartość, więc liczymy ją bez limitu zwykłych bonusów.
    if (Array.isArray(item.lost)) {
      for (const roll of (item.lost as unknown[]).slice(0,3)) {
        if (!Array.isArray(roll)||roll[0]!==chanceKey||typeof roll[1]!=='number'||!Number.isFinite(roll[1])||roll[1]<1||roll[1]>100) continue;
        bonuses[chanceKey]=(readBonus(bonuses,[chanceKey])??0)+roll[1];
      }
    }
    return bonuses;
  });
  return {
    main: characterBonus([character],worn,[chanceKey]),
    qualityChance: characterBonus([character],worn,[qualityKey]),
    mainMaterialDiscount: Math.trunc(characterBonus([character],worn,[discountKey]))
  };
}
