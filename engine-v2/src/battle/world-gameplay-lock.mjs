// A publisher takes SHARE MODE on the location table. Reserve a compatible
// gameplay write lock before reading geometry, rather than upgrading a read lock
// after a new map publication has already committed. The lock lasts until commit.
export async function lockWorldGameplay(c){
 try{await c.query('LOCK TABLE character_world_location IN ROW EXCLUSIVE MODE NOWAIT');}
 catch(e){if(e.code==='55P03')throw Error('world_publication_busy');throw e;}
}
