// Legacy northern lake and mountain-town river, in world pixel coordinates.
export function mountainLakeGeometry(){
 const t=32,width=1600,height=960;
 const rect=(...r)=>r.map(v=>v*t);
 const l=13.5,r=38,top=14,b=23.3,k=1.3;
 return {width,height,complete:false,blocked:[
 rect(0,0,.3,30),rect(48.3,0,50,30),rect(0,0,50,2.15),rect(0,27.6,50,30),
 rect(0,0,1.7,13.8),rect(0,14.65,1.7,30),rect(5.5,5.55,44.8,7.55),
 rect(l+k,top,r-k,b),rect(l,top+k,r,b-k)
 ],circles:[...[l+k,r-k].flatMap(x=>[top+k,b-k].map(y=>({x:x*t,y:y*t,r:k*t,closed:true})))]};
}
const river=[
 [54,711,782],[100,670,760],[150,645,734],[200,642,724],
 [250,651,740],[300,684,766],[350,711,795],[400,725,811],
 [439,724,816],[466,725,823],[505,735,827],[550,758,854],
 [600,797,898],[650,828,924],[700,832,926],[750,804,910],
 [800,753,867],[850,712,812],[885,700,781]
];
export function mountainTownGeometry(){
 const width=1600,height=896,sx=width/1672,sy=height/941;
 const rect=(l,t,r,b)=>[l*sx,t*sy,r*sx,b*sy];
 const polygons=[];
 for(let i=1;i<river.length;i++){
  const [y0,l0,r0]=river[i-1],[y1,l1,r1]=river[i];
  if(y0===439&&y1===466)continue; // bridge
  polygons.push([[l0*sx,y0*sy],[r0*sx,y0*sy],[r1*sx,y1*sy],[l1*sx,y1*sy]]);
 }
 return {width,height,complete:false,blocked:[rect(0,0,66,941),rect(0,0,1672,63),rect(0,875,1672,941),rect(1607,0,1672,441),rect(1607,466,1672,941)],polygons};
}
