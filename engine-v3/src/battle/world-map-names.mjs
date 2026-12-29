// [M22] Gdy odczyt potrzebuje tylko „czy mapa istnieje” albo jej nazwy, pyta raz o wszystkie, zamiast
// sprawdzać publikację i kopiować mapę z geometrią przy każdym id. Wynik obejmuje te same mapy co loadMap.
export async function loadMapNames(c,loadMap,ids){
 const wanted=[...new Set(ids)];
 if(!wanted.length)return new Map();
 if(loadMap.names)return loadMap.names(c);
 const names=new Map();
 for(const id of wanted){const map=await loadMap(c,id);if(map)names.set(id,map.name??null);}
 return names;
}
