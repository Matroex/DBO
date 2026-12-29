import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';

// The maximum character level lives in content rules (maxLevel, raised to 1 000 000 by 219), not in the schema.
// An upper bound left on a copy of that level stops every player above it from saving (082, fixed by 228).
// So each upper-bounded level column is listed here with the thing it counts. Never list a character level.
const ownLimits={
 'character_form_bonuses.level':'form bonus',
 'character_spirit_advancements.level':'spirit',
 'character_spirit_progress.level':'spirit',
 'guild_hq_upgrades.level':'guild building',
 'guilds.level':'guild',
};

test('no database check caps a level that is not listed with its own limit',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const {rows}=await pool.query(`SELECT c.conrelid::regclass::text AS table_name,a.attname AS column_name,pg_get_constraintdef(c.oid) AS definition
   FROM pg_constraint c JOIN pg_attribute a ON a.attrelid=c.conrelid AND a.attnum=ANY(c.conkey)
   WHERE c.contype='c' AND a.attname LIKE '%level%' AND c.connamespace='public'::regnamespace`);
  // "level <= 100", "level < 101" and "level = ANY (...)" all cap it; "level >= 1" does not.
  const capped=rows.filter(row=>new RegExp(`\\b${row.column_name}\\b\\)?\\s*(<|=)`).test(row.definition));
  assert.deepEqual([...new Set(capped.map(row=>row.table_name+'.'+row.column_name))].sort(),Object.keys(ownLimits).sort(),
   'Upper bounds on level columns changed. A character level gets only CHECK(level>=1):\n'+capped.map(row=>row.table_name+': '+row.definition).join('\n'));
 }finally{await pool.end();}
});
