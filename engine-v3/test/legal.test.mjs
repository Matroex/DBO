import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fillLegal} from '../src/legal.mjs';
const env={DBO_TERMS_DATE:'1 stycznia',DBO_OPERATOR_NAME:'Jan <Testowy>',DBO_OPERATOR_ADDRESS:'ul. Przykładowa 1',DBO_CONTACT_EMAIL:'kontakt@example.test',DBO_HOSTING:'Firma, Polska',DBO_DATA_TRANSFER:'Nie przekazujemy.'};
test('legal pages take operator data from the environment, escaped, and mark what is missing',async()=>{
 for(const page of ['regulamin','prywatnosc']){
  const html=await readFile(new URL('../public/'+page+'.html',import.meta.url),'utf8');
  const filled=fillLegal(html,env);
  assert.ok(filled.includes('Jan &#60;Testowy&#62;'));
  assert.ok(filled.includes('kontakt@example.test'));
  assert.equal(/\{\{|UZUPEŁNIJ/.test(filled),false,page);
  const empty=fillLegal(html,{DBO_CONTACT_EMAIL:'   '});
  assert.ok(empty.includes('<mark>[UZUPEŁNIJ: adres e-mail]</mark>'));
  assert.equal(empty.includes('{{'),false,page);
 }
});
