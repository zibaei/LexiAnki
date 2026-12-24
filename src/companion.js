// External PDF.js companion protocol. Only the packaged extension ID is allowed.
import {COMPANION_ID} from './companion-id.js';
import {getSettings,makeEntry,saveNote,translateEntry} from './quick.js';

const str=(value,max=10000)=>typeof value==='string'?value.trim().slice(0,max):'';
const mode=value=>value==='sentence'?'sentence':'word';
export function trustedCompanion(sender){
  if(sender?.id!==COMPANION_ID)return false;
  try{
    // PDF.js rewrites the viewer URL to a pretty PDF URL on its own extension origin.
    const url=new URL(sender.url);
    return url.protocol==='chrome-extension:'&&url.hostname===COMPANION_ID;
  }catch{return false;}
}
export async function handleCompanion(message,sender){
  if(!trustedCompanion(sender))return {ok:false,error:'Untrusted PDF viewer.'};
  if(message?.type==='lexi-ping')return {ok:true,version:1};
  if(message?.type==='lexi-translate'){
    const selected=str(message.capture?.selected,6000);
    if(!selected)throw new Error('Select text in the PDF first.');
    const capture={selected,block:str(message.capture?.block),offset:-1,url:'',sourceLabel:str(message.capture?.sourceLabel,500)};
    const entry=makeEntry(capture,mode(message.mode));
    try{return {ok:true,entry:await translateEntry(await getSettings(),entry)};}
    catch(e){return {ok:false,entry,error:e.message||String(e)};}
  }
  if(message?.type==='lexi-save'){
    const raw=message.entry||{};
    const entry={mode:mode(raw.mode),text:str(raw.text,10000),context:str(raw.context),translation:str(raw.translation),contextTranslation:str(raw.contextTranslation),source:'',sourceLabel:str(raw.sourceLabel,500)};
    return {ok:true,id:await saveNote(await getSettings(),entry)};
  }
  if(message?.type==='lexi-google'){
    const text=str(message.text,6000);
    if(!text)throw new Error('No text selected.');
    const url=new URL('https://translate.google.com/');
    url.search=new URLSearchParams({sl:'en',tl:'fa',text,op:'translate'});
    const options={url:url.href,active:true};
    if(sender.tab?.id!==undefined)options.openerTabId=sender.tab.id;
    await chrome.tabs.create(options);
    return {ok:true};
  }
  return {ok:false,error:'Unsupported PDF viewer request.'};
}
export function attachCompanion(){
  chrome.runtime.onMessageExternal?.addListener((message,sender,sendResponse)=>{
    if(!trustedCompanion(sender)){sendResponse({ok:false,error:'Untrusted PDF viewer.'});return false;}
    handleCompanion(message,sender).then(sendResponse,e=>sendResponse({ok:false,error:e.message||String(e)}));
    return true;
  });
}
