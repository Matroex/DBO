import test from 'node:test';
import assert from 'node:assert/strict';
import {validateUpgradeCatalog} from '../src/content/upgrade-definition.mjs';
test('editor accepts transformation destination at +9 to +10, not +10 to +11',()=>{
 const recipe={chance:100,gold:0,materials:[],target:'sayan-50-miecz'};
 const catalog={upgradeRecipes:{'saiyan:starter-red-staff:10':recipe}};
 assert.deepEqual(validateUpgradeCatalog(catalog),catalog);
 assert.throws(()=>validateUpgradeCatalog({upgradeRecipes:{'saiyan:starter-red-staff:11':recipe}}),/invalid_content_definition/);
 assert.deepEqual(validateUpgradeCatalog({upgradeRecipes:{'saiyan:starter-red-staff:10':{...recipe,target:null}}}).upgradeRecipes['saiyan:starter-red-staff:10'].target,null);
});
