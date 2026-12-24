import {test} from 'node:test';
import assert from 'node:assert/strict';
import {COMPANION_ID} from '../src/companion-id.js';

test('shortcut translates only, even when old quickSave setting is true; explicit save adds one note',async()=>{
 const handlers={};const updates=[];const network=[];const tabs=[];const routed=[];
 const on=name=>({addListener(fn){handlers[name]=fn;}});
 const realFetch=globalThis.fetch;
 globalThis.chrome={
   tabs:{create:async options=>{tabs.push(options);}},runtime:{id:'test-id',onInstalled:on('installed'),onMessage:on('message'),sendMessage:async(...args)=>{routed.push(args);return {ok:true};}},
   contextMenus:{onClicked:on('context')},commands:{onCommand:on('command')},
   action:{onClicked:on('action'),setBadgeText:async()=>{}},
   storage:{local:{get:async defaults=>({...defaults,quickSave:true})}},
   scripting:{executeScript:async ({func,args})=>{
     if(func.name==='capturePage')return [{result:{selected:'cat',block:'A cat runs.',offset:2,rect:null}}];
     if(func.name==='updatePopup')updates.push(args);
     return [{result:true}];
   }}
 };
 globalThis.fetch=async (url,opts)=>{
   if(String(url).includes('mymemory')){network.push('translate');return {ok:true,json:async()=>({responseStatus:200,responseData:{translatedText:'گربه'}})};}
   const req=JSON.parse(opts.body);network.push(req.action);
   return {ok:true,json:async()=>({error:null,result:req.action==='modelFieldNames'?['Front','Back']:123})};
 };
 try{
   await import('../src/background.js');
   await handlers.context({menuItemId:'word',selectionText:'PDF word',pageUrl:'chrome-extension://'+COMPANION_ID+'/file:///book.pdf'},{id:7});
   assert.deepEqual(routed,[[COMPANION_ID,{type:'lexi-pdf-context-menu',tabId:7,mode:'word',selection:'PDF word'}]]);
   assert.deepEqual(network,[]);assert.deepEqual(updates,[]);
   await handlers.command('quick-word',{id:1,url:'https://example.com'});
   assert.deepEqual(network,['translate']);
   assert.equal(updates.at(-1)[2],'ready');
   const entry=updates.at(-1)[1];
   assert.equal(entry.translation,'گربه');
   const opened=await new Promise(resolve=>handlers.message({type:'lexi-google',text:'cat & dog?'},{id:'test-id',tab:{id:1}},resolve));
   assert.ok(opened.ok);const url=new URL(tabs[0].url);
   assert.equal(url.origin,'https://translate.google.com');assert.equal(url.searchParams.get('text'),'cat & dog?');
   assert.equal(url.searchParams.get('sl'),'en');assert.equal(url.searchParams.get('tl'),'fa');
   assert.deepEqual(network,['translate']);
   const result=await new Promise(resolve=>handlers.message({type:'lexi-save',entry},{id:'test-id'},resolve));
   assert.equal(result.ok,true);
   assert.deepEqual(network,['translate','modelFieldNames','addNote']);
 }finally{globalThis.fetch=realFetch;delete globalThis.chrome;}
});
