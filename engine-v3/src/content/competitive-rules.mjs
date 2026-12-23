import {defaultItemQuality} from './item-definition.mjs';
const defaults={"arena":{"fightLimit":10,"refreshLimit":2,"cooldownMinutes":30,"fameBand":100,"fameTransfer":10},"tournament":{"fee":10000,"goldReward":50000,"categories":{"1-20":{"premium":5,"chest":"turniej-skrzynka-mala"},"21-50":{"premium":10,"chest":"turniej-skrzynka-srednia"},"51-100":{"premium":13,"chest":"turniej-skrzynka-duza"},"101-149":{"premium":5,"chest":"turniej-skrzynka-mala"},"150-199":{"premium":10,"chest":"turniej-skrzynka-srednia"},"200-249":{"premium":10,"chest":"turniej-skrzynka-srednia"},"250-299":{"premium":10,"chest":"turniej-skrzynka-srednia"},"300-349":{"premium":10,"chest":"turniej-skrzynka-srednia"},"350-399":{"premium":10,"chest":"turniej-skrzynka-srednia"},"400-449":{"premium":13,"chest":"turniej-skrzynka-duza"},"450-499":{"premium":13,"chest":"turniej-skrzynka-duza"},"500+":{"premium":13,"chest":"turniej-skrzynka-duza"}}},"pvp":{"zenkaiBoostPerLevel":2}};
const legacyCategories=['1-20','21-50','51-100'];
export const legacyCompetitiveRules=()=>structuredClone(defaults);
const record=x=>x&&typeof x==='object'&&!Array.isArray(x);
const int=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const need=x=>{if(!x)throw Error('invalid_content_definition');};
export function validateCompetitiveRules(data){
 // Zasady opublikowane przed dodaniem mnożnika Zenkai Boost nie mają obiektu pvp: dostaje wartość domyślną.
 if(record(data)&&!Object.hasOwn(data,'pvp'))data={...data,pvp:{...defaults.pvp}};
 need(record(data)&&Object.keys(data).length===3&&record(data.arena)&&record(data.tournament)&&record(data.pvp));
 need(Object.keys(data.pvp).length===1&&Number.isFinite(data.pvp.zenkaiBoostPerLevel)&&data.pvp.zenkaiBoostPerLevel>=0&&data.pvp.zenkaiBoostPerLevel<=1000);
 const a=data.arena,t=data.tournament;
 need(Object.keys(a).length===5&&int(a.fightLimit,1,1000)&&int(a.refreshLimit,0,100)&&int(a.cooldownMinutes,0,1440)&&int(a.fameBand,1,1000000)&&int(a.fameTransfer,1,1000000));
 need(Object.keys(t).length===3&&int(t.fee,0,Number.MAX_SAFE_INTEGER)&&int(t.goldReward,0,Number.MAX_SAFE_INTEGER)&&record(t.categories)&&legacyCategories.every(c=>Object.hasOwn(t.categories,c))&&Object.keys(t.categories).every(c=>Object.hasOwn(defaults.tournament.categories,c)));
 for(const category of Object.keys(t.categories)){
  const q=t.categories[category];need(record(q)&&Object.keys(q).length===2&&int(q.premium,0,1000000)&&typeof q.chest==='string'&&/^[a-z0-9][a-z0-9_.:-]{0,127}$/.test(q.chest));
 }
 return structuredClone(data);
}
export function competitiveReferenceIssues(rules,items){
 return Object.entries(rules.tournament.categories).filter(([,q])=>!defaultItemQuality(items.get(q.chest))).map(([category,q])=>({code:'missing_tournament_reward',target:q.chest,category}));
}
export async function loadCompetitiveRules(c,revisionId=null){
 const {rows:[row]}=await c.query("SELECT d.data FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE d.kind='combat_rules' AND d.definition_id='competitive_rules' AND (($1::uuid IS NULL AND r.status='published') OR r.id=$1)",[revisionId]);
 return validateCompetitiveRules(row?.data??legacyCompetitiveRules());
}
export function arenaFameCost(myFame,enemyFame,rules=defaults.arena){
 const diff=myFame-enemyFame,band=BigInt(rules.fameBand);
 return diff>band?(diff/band)*BigInt(rules.fameTransfer):0n;
}
