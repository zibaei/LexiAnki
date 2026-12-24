import {makeEntry,saveNote,translateEntry,getSettings} from './quick.js';
import {showPopup,updatePopup} from './popup.js';
import {isCompanionTab,forwardPdfSelection} from './pdf-context.js';

chrome.runtime.onInstalled.addListener(async()=>{
  await chrome.contextMenus.removeAll();
  for(const [id,title] of [['word','LexiAnki — Translate word'],['sentence','LexiAnki — Translate sentence']]){
    chrome.contextMenus.create({id,title,contexts:['selection']});
  }
});
function capturePage(){
  const s=window.getSelection();
  const selected=s?.toString().trim()||'';
  if(!selected || !s.rangeCount) return {selected,block:'',offset:-1,rect:null};
  const range=s.getRangeAt(0);
  const bounds=range.getBoundingClientRect();
  const rect={left:bounds.left,top:bounds.top,bottom:bounds.bottom};
  const node=range.startContainer;
  const el=node.nodeType===1?node:node.parentElement;
  const blockEl=el?.closest('p,li,blockquote,figcaption,td,h1,h2,h3,h4,[class*="subtitle"],[class*="caption"],.ytp-caption-segment')||el;
  const block=blockEl?.textContent||selected;
  let offset=-1;
  try{const pre=document.createRange();pre.selectNodeContents(blockEl);pre.setEnd(range.startContainer,range.startOffset);offset=pre.toString().length;
    if(block.slice(offset,offset+selected.length)!==selected)offset=-1;
  }catch{}
  return {selected,block:block.length<=10000?block:'',offset,rect};
}
async function capture(tab,info){
  let data={selected:info?.selectionText||'',block:'',offset:-1,rect:null};
  const frameId=info?.frameId??0;
  try{
    const res=await chrome.scripting.executeScript({target:{tabId:tab.id,frameIds:[frameId]},func:capturePage});
    if(res[0]?.result?.selected)data=res[0].result;
  }catch{}
  return {...data,frameId,url:info?.frameUrl||info?.pageUrl||tab?.url||''};
}
async function quickCapture(tab,info,mode){
  if(tab?.id===undefined)return;
  const data=await capture(tab,info);
  const target={tabId:tab.id,frameIds:[data.frameId]};
  const id=crypto.randomUUID();
  let entry=makeEntry(data,mode);
  // No network requests or saves unless the user has selected text and explicitly invoked the command.
  try{
    await chrome.scripting.executeScript({target,func:showPopup,args:[id,data.rect,entry,'Translating…']});
  }catch{await badge(tab.id,'!');return;}
  const update=async(kind,text)=>{
    try{
      const r=await chrome.scripting.executeScript({target,func:updatePopup,args:[id,entry,kind,text]});
      return r[0]?.result===true;
    }catch{return false;}
  };
  if(!entry.text){await update('error','Select a word or sentence first.');return;}
  try{
    const settings=await getSettings();
    entry=await translateEntry(settings,entry);
    if(!entry.translation){await update('ready','Enter a translation manually.');return;}
    await update('ready',entry.contextWarning||'Translation ready. Review it before saving to Anki.');
  }catch(e){await update('error',e.message||String(e));}
}
async function badge(tabId,text){
  await chrome.action.setBadgeText({tabId,text}).catch(()=>{});
  if(text)await chrome.action.setBadgeBackgroundColor({tabId,color:'#c2410c'}).catch(()=>{});
}
async function openCapture(tab){
  const data=await capture(tab,null),id=crypto.randomUUID();
  await chrome.storage.session.set({['capture:'+id]:{...data,mode:'word'}});
  await chrome.tabs.create({url:chrome.runtime.getURL('review.html?id='+id)});
}
function isPdfReader(tab){return Boolean(tab?.url&&chrome.runtime.getURL&&tab.url.startsWith(chrome.runtime.getURL('pdf.html')));}
async function dispatchCapture(tab,info,mode){
 if(isCompanionTab(tab,info)){
   const ok=await forwardPdfSelection(tab,info,mode);
   if(tab?.id!==undefined)await badge(tab.id,ok?'':'!');
   return;
 }
 if(isPdfReader(tab)){await chrome.runtime.sendMessage({type:'lexi-pdf-command',tabId:tab.id,mode,fromToolbar:Boolean(info)}).catch(()=>{});return;}
 await quickCapture(tab,info,mode);
}
chrome.contextMenus.onClicked.addListener((info,tab)=>{if(['word','sentence'].includes(info.menuItemId))return dispatchCapture(tab,info,info.menuItemId).catch(console.error);});
chrome.commands.onCommand.addListener(async(command,tab)=>{
  const t=tab||(await chrome.tabs.query({active:true,currentWindow:true}))[0];
  if(t?.id===undefined)return;
  await badge(t.id,'');
  if(command==='quick-word')await dispatchCapture(t,null,'word');
  else if(command==='quick-sentence')await dispatchCapture(t,null,'sentence');
  else if(command==='preview-only')await dispatchCapture(t,null,'word');
});
chrome.action.onClicked.addListener(tab=>{openCapture(tab).catch(console.error);});
chrome.runtime.onMessage.addListener((message,sender,sendResponse)=>{
  if(sender.id!==chrome.runtime.id)return;
  if(message?.type==='lexi-short-word'){
    (async()=>{
      try{
        const {shortWordEnabled}=await chrome.storage.local.get({shortWordEnabled:false});
        if(!shortWordEnabled||!sender.tab||sender.tab.id===undefined){sendResponse({ok:false});return;}
        await quickCapture(sender.tab,{frameId:sender.frameId,pageUrl:sender.url},'word');
        sendResponse({ok:true});
      }catch(e){sendResponse({ok:false,error:e.message});}
    })();
    return true;
  }
  if(message?.type==='lexi-google'){
    (async()=>{
      try{
        const text=typeof message.text==='string'?message.text.trim():'';
        if(!text)throw new Error('No text selected.');
        const url=new URL('https://translate.google.com/');
        url.search=new URLSearchParams({sl:'en',tl:'fa',text,op:'translate'});
        const options={url:url.href,active:true};
        if(sender.tab?.id!==undefined)options.openerTabId=sender.tab.id;
        await chrome.tabs.create(options);
        sendResponse({ok:true});
      }catch(e){sendResponse({ok:false,error:e.message||String(e)});}
    })();
    return true;
  }
  if(message?.type!=='lexi-save')return;
  (async()=>{
    try{const id=await saveNote(await getSettings(),message.entry);sendResponse({ok:true,id});}
    catch(e){sendResponse({ok:false,error:e.message||String(e)});}
  })();
  return true;
});

import {attachCompanion} from "./companion.js";
attachCompanion();
