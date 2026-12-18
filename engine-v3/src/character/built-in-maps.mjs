// Mapy wbudowane w kod (planety podboju i kwatera gildii): nie podróżuje się na nie chmurką i nie ma ich w edytorze świata.
import {planetMaps,planetSlugOfMap} from './guild-planets.mjs';
import {hqMap,hqMapId} from './guild-hq-map.mjs';
export const builtInMaps=()=>[...planetMaps(),hqMap()];
export const isBuiltInMap=mapId=>mapId===hqMapId||planetSlugOfMap(mapId)!==null;
