// Zrzut definicji dla symulatora balansu (tools/balance-sim.mjs) z opublikowanej zawartości bazy:
// DATABASE_URL=… node tools/balance-export.mjs
import {writeFile} from 'node:fs/promises';
import pg from 'pg';
import {equipmentSlots} from '../src/client/item-categories.mjs';

const client=new pg.Client({connectionString:process.env.DATABASE_URL});
await client.connect();
const {rows}=await client.query(`SELECT d.kind,d.definition_id AS id,d.data FROM content_definitions d
 JOIN content_revisions r ON r.id=d.revision_id AND r.status='published'
 WHERE d.kind IN ('combat_rules','technique','enemy') OR (d.kind='item' AND d.data->>'slot'=ANY($1))
 ORDER BY d.kind,d.definition_id`,[equipmentSlots]);
await client.end();
await writeFile(new URL('./balance-content.json',import.meta.url),'[\n'+rows.map(r=>JSON.stringify(r)).join(',\n')+'\n]\n');
console.log('Zapisano definicji: '+rows.length);
