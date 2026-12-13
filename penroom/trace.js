// Follow the exposed edges of dark pixels. Opposite winding preserves counters
// in letters and open spaces inside a graph without a white rectangle.
function traceInk(canvas,box,limit){
  const [x,y,w,h]=box;
  const scale=Math.min(limit/Math.max(w,h),1);
  const tile=document.createElement('canvas');
  tile.width=Math.max(1,Math.round(w*scale));tile.height=Math.max(1,Math.round(h*scale));
  const ctx=tile.getContext('2d',{willReadFrequently:true});
  ctx.fillStyle='white';ctx.fillRect(0,0,tile.width,tile.height);
  ctx.drawImage(canvas,x,y,w,h,0,0,tile.width,tile.height);
  const {width,height}=tile, data=ctx.getImageData(0,0,width,height).data;
  const mask=new Uint8Array(width*height), histogram=new Uint32Array(256);
  let sum=0;
  for(let i=0;i<mask.length;i++){
    const luma=Math.round(.3*data[4*i]+.59*data[4*i+1]+.11*data[4*i+2]);
    mask[i]=luma;histogram[luma]++;sum+=luma;
  }
  let best=0,threshold=165,count=0,subtotal=0;
  for(let t=0;t<245;t++){
    count+=histogram[t];subtotal+=histogram[t]*t;
    if(!count||count===mask.length)continue;
    const delta=subtotal/count-(sum-subtotal)/(mask.length-count);
    const variance=count*(mask.length-count)*delta*delta;
    if(variance>best){best=variance;threshold=t;}
  }
  threshold=Math.min(205,threshold);
  const stride=width+1,edges=new Map();
  function edge(a,b){
    if(!edges.has(a))edges.set(a,[]);
    edges.get(a).push(b);
  }
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
    const k=j*width+i,p=j*stride+i;
    if(mask[k]>threshold)continue;
    if(!j||mask[k-width]>threshold)edge(p,p+1);
    if(i+1===width||mask[k+1]>threshold)edge(p+1,p+stride+1);
    if(j+1===height||mask[k+width]>threshold)edge(p+stride+1,p+stride);
    if(!i||mask[k-1]>threshold)edge(p+stride,p);
  }
  const loops=[];
  while(edges.size){
    const start=edges.keys().next().value,points=[];
    let cur=start,lastDirection=null;
    do{
      const targets=edges.get(cur),next=targets.pop(),direction=next-cur;
      if(!targets.length)edges.delete(cur);
      if(direction!==lastDirection)points.push([cur%stride,Math.floor(cur/stride)]);
      lastDirection=direction;cur=next;
    }while(cur!==start);
    if(points.length>=3)loops.push(points);
  }
  if(!loops.length)throw Error('No dark ink found. Use a closer crop or a clearer image.');
  return {width,height,loops};
}
function contourPath(loops,project,maxStep=Infinity){
  return loops.map(points=>{
    const mapped=[];
    for(let i=0;i<points.length;i++){
      const [x,y]=points[i],[u,v]=points[(i+1)%points.length];
      const steps=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)/maxStep));
      for(let k=0;k<steps;k++)mapped.push(project(x+(u-x)*k/steps,y+(v-y)*k/steps).join(','));
    }
    return 'M'+mapped.join('L')+'Z';
  }).join('');
}
