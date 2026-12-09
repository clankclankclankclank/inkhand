import assert from 'node:assert/strict';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE);
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({acceptDownloads:true});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:4173/',{waitUntil:'load'});
 await page.getByRole('button',{name:'Personal letter',exact:true}).click();
 await page.getByRole('button',{name:'Journal',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('#pages canvas')?.width>0,{},{timeout:30000});
 const dl=page.waitForEvent('download');await page.getByRole('button',{name:'Download PDF',exact:true}).click();const f=await dl;
 assert.equal(f.suggestedFilename(),'inkhand-generated.pdf');assert.equal(await f.failure(),null);
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
