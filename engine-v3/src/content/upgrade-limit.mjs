import {isEndlessEquipment} from '../../dist/domain/item-scaling.js';
import {isEquipmentSlot} from './item-definition.mjs';

// Limit ulepszeĹ„ (item_scaling.maxUpgrade) dotyczy ekwipunku poza PvP i zestawami bez koĹ„ca oraz przedmiotĂłw-znakĂłw.
// WÄ™dka i Energie KI majÄ… wĹ‚asne sufity.
const limited=(id,data,signs)=>Object.hasOwn(signs,id)||data?.stackable===false&&isEquipmentSlot(data.slot)&&data.category!=='pvp'&&!isEndlessEquipment(id);

// NajwyĹĽszy poziom wedĹ‚ug opublikowanej treĹ›ci, jako funkcja (id, dane przedmiotu).
export async function publishedCeiling(c){
 const {rows}=await c.query("SELECT d.definition_id,d.data FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE r.status='published' AND d.kind='combat_rules' AND d.definition_id IN ('item_scaling','sign_bonuses')");
 const rules=new Map(rows.map(r=>[r.definition_id,r.data]));
 const max=rules.get('item_scaling')?.maxUpgrade??Infinity,signs=rules.get('sign_bonuses')??{};
 return (id,data)=>limited(id,data,signs)?max:Infinity;
}

// Poziom, z jakim przedmiot moĹĽe teraz trafiÄ‡ do gracza. WoĹ‚a siÄ™ go w transakcji przed zapisem: blokada tabeli
// trzyma publikacjÄ™ do koĹ„ca tej transakcji (albo czeka na jej koniec), wiÄ™c limit nie zestarzeje siÄ™ przed zapisem.
export async function allowedUpgrade(c,definitionId,level){
 if(!level)return 0;
 await c.query('LOCK TABLE inventory_items IN ROW EXCLUSIVE MODE');
 const ceiling=await publishedCeiling(c);
 const {rows:[item]}=await c.query("SELECT d.data FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE r.status='published' AND d.kind='item' AND d.definition_id=$1",[definitionId]);
 return Math.min(level,ceiling(definitionId,item?.data));
}

// Publikacja z niĹĽszym limitem trwale obniĹĽa przedmioty graczy; dawnych poziomĂłw nie zapisujemy.
export async function lowerToUpgradeLimit(c,previousDefinitions,definitions){
 const combat=(list,id)=>list.find(d=>d.kind==='combat_rules'&&d.id===id)?.data;
 const max=combat(definitions,'item_scaling')?.maxUpgrade;
 if(!(max<combat(previousDefinitions,'item_scaling')?.maxUpgrade))return;
 const signs=combat(definitions,'sign_bonuses')??{};
 const ids=definitions.filter(d=>d.kind==='item'&&limited(d.id,d.data,signs)).map(d=>d.id);
 // EXCLUSIVE nie wpuszcza takĹĽe SELECT ... FOR UPDATE: nikt nie trzyma starego poziomu do przepisania.
 await c.query('LOCK TABLE character_mail, inventory_items, market_offers, stored_items IN EXCLUSIVE MODE NOWAIT');
 await c.query('UPDATE inventory_items SET upgrade_level=$1 WHERE upgrade_level>$1 AND definition_id=ANY($2::text[])',[max,ids]);
 await c.query('UPDATE stored_items SET upgrade_level=$1 WHERE upgrade_level>$1 AND definition_id=ANY($2::text[])',[max,ids]);
 await c.query("UPDATE market_offers SET upgrade_level=$1 WHERE status='open' AND upgrade_level>$1 AND definition_id=ANY($2::text[])",[max,ids]);
 // ZaĹ‚Ä…cznik niesie poziom w upgradeLevel (GM) albo enhancement (nagroda z zadania).
 for(const key of ['upgradeLevel','enhancement'])await c.query("UPDATE character_mail SET attachment=jsonb_set(attachment,ARRAY[$3::text],to_jsonb($1::int)) WHERE claimed_at IS NULL AND (attachment->>$3)::int>$1 AND attachment->>'definitionId'=ANY($2::text[])",[max,ids,key]);
}
