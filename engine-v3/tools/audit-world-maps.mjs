import {loadIslandRaster} from '../src/battle/world-island-raster.mjs';
import {readFile} from 'node:fs/promises';
import {createWorldMapCatalog} from '../src/battle/world-map-catalog.mjs';
import {auditWorldMaps} from '../src/battle/world-map-audit.mjs';
const pack=JSON.parse(await readFile(new URL('../../data/gm-world-published.json',import.meta.url),'utf8'));
const rows=await auditWorldMaps(createWorldMapCatalog(pack,{islandRaster:await loadIslandRaster()}));
console.log(JSON.stringify({maps:rows.length,complete:rows.filter(r=>r.geometry==='complete').length,rows},null,2));
