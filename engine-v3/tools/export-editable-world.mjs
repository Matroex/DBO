import {readFile} from 'node:fs/promises';
import {createWorldMapCatalog} from '../src/battle/world-map-catalog.mjs';
import {exportEditableWorld,validateEditableWorld} from '../src/battle/world-map-editor.mjs';
const pack=JSON.parse(await readFile(new URL('../../data/gm-world-published.json',import.meta.url),'utf8'));
const draft=validateEditableWorld(await exportEditableWorld(createWorldMapCatalog(pack)));
process.stdout.write(JSON.stringify(draft,null,2)+'\n');
