import {validateWorldStep} from '../../src/battle/world-movement.mjs';
// Test-only planner on a 10px lattice anchored at the actual arrival. Every
// edge is checked by the production validator and stays within the movement cap.
export function findTestWalk(geometry,start,goal,{step=10,maxNodes=50000}={}){
 if(goal(start))return [];
 const point=(x,y)=>({x:start.x+x*step,y:start.y+y*step});
 const nodes=[{x:0,y:0,parent:-1}],seen=new Set(['0,0']);
 for(let i=0;i<nodes.length&&i<maxNodes;i++){
  const n=nodes[i],from=point(n.x,n.y);
  for(const [dx,dy] of [[0,1],[1,0],[0,-1],[-1,0]]){
   const x=n.x+dx,y=n.y+dy,key=x+','+y;
   if(seen.has(key))continue;
   seen.add(key);const to=point(x,y);
   try{validateWorldStep(geometry,from,to,step+0.000001);}catch{continue;}
   if(goal(to)){
    const path=[to];for(let j=i;nodes[j].parent!==-1;j=nodes[j].parent)path.push(point(nodes[j].x,nodes[j].y));
    return path.reverse();
   }
   nodes.push({x,y,parent:i});
  }
 }
 return null;
}
