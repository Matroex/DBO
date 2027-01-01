// Odczyt po id z panelu admina: id „constructor” nie może trafiać w prototyp mapy.
export function ownValue<T>(map:Readonly<Record<string,T>>|null|undefined,key:string):T|undefined{
 return map&&Object.hasOwn(map,key)?map[key]:undefined;
}
