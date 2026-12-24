import {createRequire} from 'node:module'; const {chromium}=createRequire(import.meta.url)('playwright');
import assert from 'node:assert/strict';
import {showPopup,updatePopup} from '../src/popup.js';
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
try {
 const page=await browser.newPage({viewport:{width:1000,height:800}});
 await page.setContent('<html><body><p>Example video page</p></body></html>');
 await page.evaluate(({show,update})=>{
   const original=Element.prototype.attachShadow;
   Element.prototype.attachShadow=function(options){const root=original.call(this,options);window.testRoot=root;return root;};
   window.playerKeys=0;
   window.addEventListener('keydown',e=>{if(e.code==='Space')window.playerKeys++;},true);
   window.messages=[];
   window.chrome={runtime:{sendMessage:async msg=>{messages.push(msg);return {ok:true};}}};
   const entry={mode:'word',text:'resilient',translation:'test',context:'A resilient person.',contextTranslation:'',source:''};
   (0,eval)('('+show+')')('id',null,entry,'loading');
   (0,eval)('('+update+')')('id',entry,'ready','ready');
 },{show:showPopup.toString(),update:updatePopup.toString()});
 await page.waitForFunction(()=>window.testRoot.querySelector('iframe').contentDocument?.querySelector('textarea'));
 await page.evaluate(()=>window.testRoot.querySelector('iframe').contentDocument.querySelector('textarea').focus());
 await page.keyboard.press('End');
 await page.keyboard.type(' word');
 assert.equal(await page.evaluate(()=>window.playerKeys),0);
 assert.equal(await page.evaluate(()=>window.testRoot.querySelector('iframe').contentDocument.querySelector('textarea').value),'test word');
 // Simulate the tab visibility event (headless tabs may all report visible).
 await page.evaluate(()=>{Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});document.dispatchEvent(new Event('visibilitychange'));});
 assert.ok(await page.evaluate(()=>document.getElementById('lexianki-quick-popup')));
 const coords=await page.evaluate(()=>Array.from(window.testRoot.querySelectorAll('button')).find(b=>b.textContent==='Google Translate').getBoundingClientRect().toJSON());
 await page.mouse.click(coords.x+coords.width/2,coords.y+coords.height/2);
 assert.equal(await page.evaluate(()=>window.messages.at(-1)?.type),'lexi-google');
 assert.equal(await page.evaluate(()=>window.messages.at(-1)?.text),'resilient');
 assert.equal(await page.evaluate(()=>window.testRoot.querySelector('iframe').contentDocument.querySelector('textarea').value),'test word');
 const save=await page.evaluate(()=>window.testRoot.querySelector('button.primary').getBoundingClientRect().toJSON());
 await page.mouse.click(save.x+save.width/2,save.y+save.height/2);
 assert.equal(await page.evaluate(()=>window.messages.at(-1)?.entry?.translation),'test word');
 await page.mouse.click(10,10);
 assert.equal(await page.evaluate(()=>Boolean(document.getElementById('lexianki-quick-popup'))),false);
 console.log('Chromium integration check passed: keyboard isolation, draft preservation, Google selection, manual save, outside dismissal.');
}finally{await browser.close();}
