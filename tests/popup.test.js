import {test} from 'node:test';
import assert from 'node:assert/strict';
import {showPopup,updatePopup} from '../src/popup.js';

test('popup stays open inside; dismisses on outside click but not on hidden tab, and late responses cannot reopen it',()=>{
 const old={document:globalThis.document,innerWidth:globalThis.innerWidth,innerHeight:globalThis.innerHeight,window:globalThis.window};
 let host=null;
 class Element extends EventTarget{
   constructor(){super();this.style={};this.dataset={};}
   append(){} setAttribute(){} attachShadow(){return new Element();}
   getBoundingClientRect(){return {width:365,height:200};}
   remove(){if(host===this)host=null;}
 }
 const doc=new EventTarget();
 doc.createElement=()=>new Element();
 doc.getElementById=()=>host;
 doc.documentElement={append(e){host=e;}};
 doc.visibilityState='visible';
 globalThis.window=new EventTarget();globalThis.document=doc;globalThis.innerWidth=1024;globalThis.innerHeight=768;
 const entry={text:'apple',translation:'سیب',context:'An apple.'};
 const click=path=>{const e=new Event('pointerdown');e.composedPath=()=>path;doc.dispatchEvent(e);};
 try{
   showPopup('one',null,entry,'ready');
   const original=host;
   click([original,doc]);
   assert.equal(host,original);
   click([new Element(),doc]);
   assert.equal(host,null);
   assert.equal(updatePopup('one',entry,'ready','late'),false);
   showPopup('two',null,entry,'ready');
   doc.visibilityState='hidden';doc.dispatchEvent(new Event('visibilitychange'));
   assert.ok(host);
   assert.equal(updatePopup('two',entry,'ready','translation'),true);
   doc.visibilityState='visible';showPopup('three',null,entry,'ready');
   const key=new Event('keydown');key.key='Escape';doc.dispatchEvent(key);
   assert.equal(host,null);
 }finally{for(const [k,v] of Object.entries(old)){if(v===undefined)delete globalThis[k];else globalThis[k]=v;}}
});
