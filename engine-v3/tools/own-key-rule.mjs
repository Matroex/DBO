// Ids come from the database and admin content, and 'constructor' is a valid one. Reading it from a plain object that
// has no such key returns a function from Object.prototype, so the ?? or || fallback never runs (T-061, PR 199).
const idName=/^(id|\w+Id|\w+_id)$/;
const unwrap=node=>node.type==='ChainExpression'||node.type==='TSNonNullExpression'?unwrap(node.expression):node;

export const ownKey={
 meta:{type:'problem',schema:[],messages:{inherited:'An id such as "constructor" reads Object.prototype here, so the fallback never runs. Check Object.hasOwn(object,key) first, or keep the values in a Map.'}},
 create:context=>({
  'LogicalExpression[operator=/^(\\?\\?|\\|\\|)$/]'(node){
   const read=unwrap(node.left);
   if(read.type!=='MemberExpression'||!read.computed)return;
   const key=unwrap(read.property);
   if(key.type==='MemberExpression'&&!key.computed&&idName.test(key.property.name))context.report({node:read,messageId:'inherited'});
  },
 }),
};
