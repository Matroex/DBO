// Ids come from the database and admin content, and 'constructor' is a valid one. Reading it from a plain object that
// has no such key returns a function from Object.prototype, so the ?? or || fallback never runs (T-061, PR 199).
const idName=/^(id|\w+Id|\w+_id)$/;
const unwrap=node=>node.type==='ChainExpression'||node.type==='TSNonNullExpression'?unwrap(node.expression):node;
// m.id, m?.id, id, definitionId, and any of them in String(...).
const isId=node=>{
 const key=unwrap(node);
 if(key.type==='Identifier')return idName.test(key.name);
 if(key.type==='MemberExpression')return !key.computed&&idName.test(key.property.name);
 return key.type==='CallExpression'&&key.callee.name==='String'&&key.arguments.length===1&&isId(key.arguments[0]);
};

export const ownKey={
 meta:{type:'problem',schema:[],messages:{inherited:'An id such as "constructor" reads Object.prototype here, so the fallback never runs. Check Object.hasOwn(object,key) first, or keep the values in a Map.'}},
 create:context=>{
  const check=node=>{
   const read=unwrap(node.left);
   if(read.type==='MemberExpression'&&read.computed&&isId(read.property))context.report({node:read,messageId:'inherited'});
  };
  return {'LogicalExpression[operator=/^(\\?\\?|\\|\\|)$/]':check,'AssignmentExpression[operator=/^(\\?\\?=|\\|\\|=)$/]':check};
 },
};
