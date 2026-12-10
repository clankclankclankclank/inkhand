(function(root){
'use strict';
const complex=text=>/[^\u0000-\u024f]/u.test(text)||/\p{Mark}/u.test(text);
const rtl=text=>/^[\s\p{P}\p{N}]*[\p{Script=Arabic}\p{Script=Hebrew}]/u.test(text);
const tokens=text=>{if(!/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u.test(text)||typeof Intl.Segmenter!=='function')return text.split(/\s+/u);return Array.from(new Intl.Segmenter(undefined,{granularity:'word'}).segment(text),s=>s.segment).filter(s=>s.trim());};
const pdfUnicode=text=>'FEFF'+Array.from({length:text.length},(_,i)=>text.charCodeAt(i).toString(16).padStart(4,'0')).join('').toUpperCase();
const pageText=page=>page.lines.map(l=>(l.bullet?(l.bullet==='dot'?'• ':l.bullet+' '):'')+l.items.filter(i=>!i.strike).map(i=>i.t+(i.ins?' '+i.ins:'')).join(' ')).join('\n');
const api={complex,rtl,tokens,pdfUnicode,pageText};if(typeof module==='object'&&module.exports)module.exports=api;else root.InkText=api;
})(globalThis);