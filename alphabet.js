// Match isolated characters in reading order, without a model download.
(() => {
  const upper = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const lower = upper.toLowerCase();
  const digits = '0123456789';

  function spans(counts, threshold, gap) {
    const groups = [];
    for (let i = 0; i < counts.length; i++) {
      if (counts[i] < threshold) continue;
      const last = groups.at(-1);
      if (last && i - last.end <= gap) last.end = i + 1;
      else groups.push({ start:i, end:i+1 });
    }
    return groups;
  }

  function boxes({w,h,mask}) {
    const rows = new Uint32Array(h);
    for (let i=0;i<mask.length;i++) if (mask[i]) rows[Math.floor(i/w)]++;
    const max = rows.reduce((a,b)=>Math.max(a,b),0);
    const results = [];
    for (const line of spans(rows, Math.max(3,max*.024), Math.max(5,w*.009))) {
      const height = line.end-line.start;
      if (height < 10) continue;
      const cols = new Uint32Array(w);
      for (let y=line.start;y<line.end;y++)
        for (let x=0;x<w;x++) cols[x]+=mask[y*w+x];
      for (const col of spans(cols,1,Math.max(1,height*.04))) {
        let top=line.end, bottom=line.start, count=0;
        for(let y=line.start;y<line.end;y++) {
          for(let x=col.start;x<col.end;x++) if(mask[y*w+x]) {
            top=Math.min(top,y);bottom=Math.max(bottom,y+1);count++;
          }
        }
        if (bottom-top < height*.24 || count < 12) continue;
        results.push({x:col.start,y:top,width:col.end-col.start,height:bottom-top});
      }
    }
    return results;
  }

  function glyph(page,box,char) {
    const {XH,BAND,BASEY}=window.FB;
    const {x,y,width,height}=box;
    const crop=document.createElement('canvas');
    crop.width=width; crop.height=height;
    const ctx=crop.getContext('2d'), pixels=ctx.createImageData(width,height);
    for(let j=0;j<height;j++)
      for(let i=0;i<width;i++)
        pixels.data[(j*width+i)*4+3]=page.alpha[(y+j)*page.w+x+i];
    ctx.putImageData(pixels,0,0);
    const above=/[A-Z0-9bdfhikltj]/.test(char)?1.48:1;
    const below=/[gjpqy]/.test(char) ? .46 : 0;
    const target=(above+below)*XH;
    const c=document.createElement('canvas');
    c.width=Math.max(8, Math.min(145,Math.round(target*width/height)+6)); c.height=BAND;
    c.getContext('2d').drawImage(crop,3,BASEY-above*XH,c.width-6,target);
    return {c,w:c.width,score:0};
  }

  window.alphabetFont = (canvas, name, order) => {
    const page=window.FB._i.analyzePage(canvas,true);
    const chars=boxes(page);
    const presets={26:upper,52:upper+lower,62:upper+lower+digits};
    const labels=(order || '').replace(/\s/g,'') || presets[chars.length];
    if (!labels || chars.length!==labels.length || !/^[a-zA-Z0-9]+$/.test(labels))
      throw Error('Found '+chars.length+' separate shapes. '+(labels?'Expected '+labels.length+'. ':'')+
        'Leave clear gaps, remove stray marks or enter the exact letter order.');
    const glyphs={};
    chars.forEach((box,i)=>{
      const key=labels[i];
      const list=glyphs[key] ||= [];
      if(list.length<10)list.push(glyph(page,box,key));
    });
    const smallCaps = labels === upper;
    return {name,glyphs,smallCaps,space:40,slant:0,color:page.color,stats:{alphabet:true}};
  };
})();
