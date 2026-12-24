import {test} from 'node:test';
import assert from 'node:assert/strict';
import {COMPANION_ID} from '../src/companion-id.js';
import {isCompanionTab,forwardPdfSelection} from '../src/pdf-context.js';

test('route only the known companion origin, including pretty PDF URLs',()=>{
 const url='chrome-extension://'+COMPANION_ID+'/file:///home/book.pdf';
 assert.equal(isCompanionTab({url},null),true);
 assert.equal(isCompanionTab({}, {frameUrl:url}),true);
 assert.equal(isCompanionTab({}, {pageUrl:url}),true);
 assert.equal(isCompanionTab({url:'https://example.org/'+url},null),false);
 assert.equal(isCompanionTab({url:'chrome-extension://unknown/viewer.html'},null),false);
});
test('right click forwards only selected text and target tab to the companion',async()=>{
 const sent=[];
 globalThis.chrome={runtime:{sendMessage:async(...args)=>{sent.push(args);return {ok:true};}}};
 try{
  const tab={id:42,url:'chrome-extension://'+COMPANION_ID+'/file:///private.pdf'};
  assert.equal(await forwardPdfSelection(tab,{selectionText:'  hello  ',pageUrl:tab.url},'sentence'),true);
  assert.deepEqual(sent,[[COMPANION_ID,{type:'lexi-pdf-context-menu',tabId:42,mode:'sentence',selection:'hello'}]]);
  assert.equal(await forwardPdfSelection({id:9,url:'https://example.org'},{selectionText:'test'},'word'),false);
  assert.equal(sent.length,1);
  chrome.runtime.sendMessage=async()=>{throw new Error('not installed');};
  assert.equal(await forwardPdfSelection(tab,{selectionText:'hello'},'word'),false);
 }finally{delete globalThis.chrome;}
});
