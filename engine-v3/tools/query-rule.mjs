// pool and client are untyped (any), so no-floating-promises cannot see database queries.
// Follows the promise of every .query() call upwards and reports it when nothing receives its rejection.
const discardingCallees=new Set(['forEach','setTimeout','setInterval','setImmediate','on','once']);
const calleeName=call=>call.callee.name??call.callee.property?.name;

function discarded(node){
 for(;;){
  const parent=node.parent;
  if(parent.type==='ExpressionStatement')return true;
  if(parent.type==='ChainExpression'||parent.type==='LogicalExpression'||parent.type==='ConditionalExpression'
   ||parent.type==='SequenceExpression'||(parent.type==='UnaryExpression'&&parent.operator==='void')){node=parent;continue;}
  if(parent.type==='MemberExpression'&&parent.object===node&&parent.parent.type==='CallExpression'&&parent.parent.callee===parent){
   const call=parent.parent,method=parent.property.name;
   if(method==='catch'&&call.arguments.length)return false;
   if(method==='then'&&call.arguments.length>1)return false;
   if(method!=='then'&&method!=='catch'&&method!=='finally')return false;
   node=call;continue;
  }
  // An arrow returns the promise to its caller; these callers throw it away.
  if(parent.type==='ArrowFunctionExpression'&&parent.body===node)
   return parent.parent.type==='CallExpression'&&discardingCallees.has(calleeName(parent.parent));
  return false;
 }
}

export const queryHandled={
 meta:{type:'problem',schema:[],messages:{floating:'await the query or handle it with .catch'}},
 create:context=>({
  'CallExpression[callee.property.name="query"]'(node){
   if(discarded(node))context.report({node,messageId:'floating'});
  },
 }),
};
