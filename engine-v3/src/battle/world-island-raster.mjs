import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {PNG} from 'pngjs';
const SIZE=15,MAX_PIXELS=16777216,MAX_BYTES=67108864;
const invalid=()=>Error('invalid_island_png');
// Area-weighted resampling in premultiplied alpha. The browser canvas
// implementation can use a different filter; never label this as pixel parity.
export function sampleIslandRgba({width,height,data}){
 if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<SIZE||height<SIZE||width*height>MAX_PIXELS||!data||data.length!==width*height*4)throw invalid();
 const rgba=[];
 for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
  const x0=x*width/SIZE,x1=(x+1)*width/SIZE,y0=y*height/SIZE,y1=(y+1)*height/SIZE;
  let r=0,g=0,b=0,a=0,area=0;
  for(let py=Math.floor(y0);py<Math.ceil(y1);py++)for(let px=Math.floor(x0);px<Math.ceil(x1);px++){
   if(px>=width||py>=height)continue;
   const w=(Math.min(px+1,x1)-Math.max(px,x0))*(Math.min(py+1,y1)-Math.max(py,y0)),i=(py*width+px)*4,alpha=data[i+3]/255;
   area+=w;a+=w*alpha;r+=w*alpha*data[i];g+=w*alpha*data[i+1];b+=w*alpha*data[i+2];
  }
  rgba.push(a?Math.round(r/a):0,a?Math.round(g/a):0,a?Math.round(b/a):0,Math.round(255*a/area));
 }
 return rgba;
}
export function decodeIslandRaster(bytes){
 if(!Buffer.isBuffer(bytes)||bytes.length<33||bytes.length>MAX_BYTES||!bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||bytes.toString('ascii',12,16)!=='IHDR')throw invalid();
 const w=bytes.readUInt32BE(16),h=bytes.readUInt32BE(20);
 if(w<SIZE||h<SIZE||w*h>MAX_PIXELS)throw invalid();
 const decoded=PNG.sync.read(bytes,{checkCRC:true});
 return {version:1,width:SIZE,height:SIZE,sourceSha256:createHash('sha256').update(bytes).digest('hex'),rgba:sampleIslandRgba(decoded)};
}
export async function loadIslandRaster(path=new URL('../../../assets/maps/wyspa-genialnego-zolwia.png',import.meta.url)){
 let bytes;try{bytes=await readFile(path);}catch(e){if(e.code==='ENOENT')return null;throw e;}
 return decodeIslandRaster(bytes);
}
