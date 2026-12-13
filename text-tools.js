(function(root){
'use strict';
const complex=text=>/[^\u0000-\u024f]/u.test(text)||/\p{Mark}/u.test(text);
const rtl=text=>/^[\s\p{P}\p{N}]*[\p{Script=Arabic}\p{Script=Hebrew}]/u.test(text);
const tokens=text=>{if(!/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u.test(text)||typeof Intl.Segmenter!=='function')return text.split(/\s+/u);return Array.from(new Intl.Segmenter(undefined,{granularity:'word'}).segment(text),s=>s.segment).filter(s=>s.trim());};
const pdfUnicode=text=>'FEFF'+Array.from({length:text.length},(_,i)=>text.charCodeAt(i).toString(16).padStart(4,'0')).join('').toUpperCase();
const pageText=page=>page.lines.map(l=>(l.bullet?(l.bullet==='dot'?'• ':l.bullet+' '):'')+l.items.filter(i=>!i.strike).map(i=>i.t+(i.ins?' '+i.ins:'')).join(' ')).join('\n');
// [[wrong=>right]] writes "wrong" struck through, then "right" beside it (Penroom's correction syntax).
const marked=text=>{const out=[];let at=0;const add=(t,strike)=>{for(const w of tokens(t))if(w)out.push(strike?{t:w,strike:true}:{t:w});};
// Text touching a correction ("]].") stays on the corrected word.
const glue=t=>{if(at&&out.length&&t&&!/^\s/.test(t)){const [first,...rest]=t.split(/(?=\s)/);out[out.length-1].t+=first;t=rest.join('');}add(t,false);};for(const m of text.matchAll(/\[\[([^\]\n]+?)=> *([^\]\n]+?)\]\]/g)){glue(text.slice(at,m.index));add(m[1],true);add(m[2],false);at=m.index+m[0].length;}glue(text.slice(at));return out;};
const isPageBreak=line=>/^\s*\[page break\]\s*$/i.test(line);
const api={complex,rtl,tokens,marked,isPageBreak,pdfUnicode,pageText};if(typeof module==='object'&&module.exports)module.exports=api;else root.InkText=api;
})(globalThis);