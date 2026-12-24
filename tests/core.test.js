import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULTS,composeNote,sentenceAt,normalizeEndpoint} from '../src/core.js';
import {translate} from '../src/providers.js';
import {anki} from '../src/anki.js';
test('selected word gets its own sentence',()=>assert.equal(sentenceAt('One bird flew. Improve your English. Last sentence.','Improve'),'Improve your English.'));
test('explicit offset disambiguates',()=>assert.equal(sentenceAt('A cat sleeps. A cat runs.','cat',16),'A cat runs.'));
test('sentence selection can include two',()=>assert.equal(sentenceAt('First. Second. Third.','First. Second.'),'First. Second.'));
test('card fields escaped, tags and destination correct',()=>{
 const n=composeNote(DEFAULTS,{text:'<word>',translation:'معنی <img>',context:'A word.',contextTranslation:'جمله',source:'javascript:alert(1)',mode:'word'});
 assert.equal(n.fields.Front,'&lt;word&gt;');assert.ok(n.fields.Back.includes('&lt;img&gt;'));assert.ok(!n.fields.Back.includes('javascript'));assert.equal(n.deckName,'English Vocabulary');assert.equal(n.options.allowDuplicate,false);
});
test('endpoint protocol',()=>{assert.equal(normalizeEndpoint('http://localhost:5000/translate').hostname,'localhost');assert.throws(()=>normalizeEndpoint('http://example.org'));});
test('provider and Anki requests (mocked)',async()=>{
 const original=globalThis.fetch;
 try{
  globalThis.fetch=async (url,options)=>{
   if(String(url).includes('mymemory')){assert.equal(new URL(url).searchParams.get('langpair'),'en|fa');return {ok:true,json:async()=>({responseStatus:200,responseData:{translatedText:'سلام'}})};}
   if(String(url).includes('/translate')){assert.deepEqual(JSON.parse(options.body),{text:'hello',source:'en',target:'fa'});return {ok:true,json:async()=>({translation:'سلام'})};}
   assert.equal(JSON.parse(options.body).action,'version');return {ok:true,json:async()=>({result:6,error:null})};
  };
  assert.equal(await translate('hello',DEFAULTS),'سلام');assert.equal(await translate('hello',{provider:'custom',endpoint:'http://localhost:5000/translate'}),'سلام');assert.equal(await anki('version'),6);
 }finally{globalThis.fetch=original;}
});
