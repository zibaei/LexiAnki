import {test} from 'node:test';
import assert from 'node:assert/strict';
import {handleCompanion,trustedCompanion} from '../src/companion.js';
import {COMPANION_ID} from '../src/companion-id.js';
import {readFile} from 'node:fs/promises';

test('manifest permits only the known companion ID',async()=>{
 const manifest=JSON.parse(await readFile(new URL('../manifest.json',import.meta.url)));
 assert.deepEqual(manifest.externally_connectable,{ids:[COMPANION_ID]});
 assert.equal(trustedCompanion({id:COMPANION_ID,url:'https://example.org'}),false);
 assert.equal(trustedCompanion({id:'wrong',url:'chrome-extension://'+COMPANION_ID+'/viewer.html'}),false);
 assert.equal(trustedCompanion({id:COMPANION_ID,url:'chrome-extension://'+COMPANION_ID+'/file:///home/test.pdf'}),true);
});

test('PDF bridge translates without saving, then only saves explicit edited card',async()=>{
 const sender={id:COMPANION_ID,url:'chrome-extension://'+COMPANION_ID+'/content/web/viewer.html',tab:{id:3}};
 const calls=[],tabs=[];const realFetch=globalThis.fetch;
 globalThis.chrome={storage:{local:{get:async defaults=>defaults}},tabs:{create:async x=>tabs.push(x)}};
 globalThis.fetch=async (url,options)=>{
  if(String(url).includes('mymemory')){
   calls.push('translate');
   return {ok:true,json:async()=>({responseStatus:200,responseData:{translatedText:'translation'}})};
  }
  const req=JSON.parse(options.body);calls.push(req.action);
  if(req.action==='addNote'){
   assert.match(req.params.note.fields.Back,/edited translation/);
   assert.match(req.params.note.fields.Back,/Book.pdf/);
   assert.doesNotMatch(req.params.note.fields.Back,/file:\/\//);
  }
  return {ok:true,json:async()=>({error:null,result:req.action==='modelFieldNames'?['Front','Back']:123})};
 };
 try{
  assert.equal((await handleCompanion({type:'lexi-ping'},sender)).version,1);
  assert.equal((await handleCompanion({type:'lexi-save'},{id:'bad'})).ok,false);
  const a=await handleCompanion({type:'lexi-translate',mode:'word',capture:{selected:'cat',block:'The cat runs.',sourceLabel:'Book.pdf — page 1',url:'file:///private.pdf'}},sender);
  assert.equal(a.ok,true);assert.equal(a.entry.text,'cat');assert.equal(a.entry.context,'The cat runs.');
  assert.deepEqual(calls,['translate']);assert.equal(a.entry.source,'');
  const g=await handleCompanion({type:'lexi-google',text:a.entry.text},sender);
  assert.equal(g.ok,true);assert.equal(new URL(tabs[0].url).searchParams.get('text'),'cat');
  let s=await handleCompanion({type:'lexi-save',entry:{...a.entry,translation:'edited translation'}},sender);
  assert.equal(s.id,123);
  assert.deepEqual(calls,['translate','modelFieldNames','addNote']);
 }finally{globalThis.fetch=realFetch;delete globalThis.chrome;}
});

test('provider failure returns editable original text',async()=>{
 const sender={id:COMPANION_ID,url:'chrome-extension://'+COMPANION_ID+'/'};
 const realFetch=globalThis.fetch;
 globalThis.chrome={storage:{local:{get:async defaults=>defaults}}};
 globalThis.fetch=async()=>{throw new Error('offline');};
 try{
  const result=await handleCompanion({type:'lexi-translate',mode:'sentence',capture:{selected:'hello'}},sender);
  assert.equal(result.ok,false);assert.equal(result.entry.text,'hello');assert.equal(result.error,'offline');
 }finally{globalThis.fetch=realFetch;delete globalThis.chrome;}
});
