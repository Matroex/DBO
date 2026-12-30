import test from 'node:test';
import assert from 'node:assert/strict';
import {setItemDragImage} from '../public/drag-image.mjs';

function drag(img){
 const calls=[],drawn=[],canvas={style:{},getContext:()=>({drawImage:(...a)=>drawn.push(a)}),remove(){calls.push('removed');}};
 globalThis.document={createElement:()=>canvas,body:{append:node=>calls.push(node===canvas?'appended':'other')}};
 globalThis.window={devicePixelRatio:2};
 setItemDragImage({clientX:110,clientY:230,dataTransfer:{setDragImage:(...a)=>calls.push(a)}},{querySelector:()=>img});
 return {calls,drawn,canvas};
}

test('pod myszą sama grafika w rozmiarze z kratki, chwycona w tym samym miejscu',async()=>{
 const img={complete:true,naturalWidth:100,naturalHeight:200,getBoundingClientRect:()=>({left:100,top:200,width:50,height:50})};
 const {calls,drawn,canvas}=drag(img);
 assert.deepEqual([canvas.width,canvas.height],[100,100]);
 assert.match(canvas.style.cssText,/width:50px;height:50px/);
 assert.deepEqual(drawn,[[img,25,0,50,100]]);
 assert.deepEqual(calls,['appended',[canvas,10,30]]);
 await new Promise(resolve=>setTimeout(resolve));
 assert.equal(calls.at(-1),'removed');
});

test('bez wczytanej grafiki zostaje obrazek przeglądarki',()=>{
 for(const img of [null,{complete:false,naturalWidth:0},{complete:true,naturalWidth:0}])assert.deepEqual(drag(img).calls,[]);
});
