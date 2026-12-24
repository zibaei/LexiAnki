import {COMPANION_ID} from './companion-id.js';

function isCompanionUrl(value){
  try{
    const url=new URL(value);
    return url.protocol==='chrome-extension:'&&url.hostname===COMPANION_ID;
  }catch{return false;}
}

// The viewer is an extension page rather than an injectable website.
export function isCompanionTab(tab,info){
  return [info?.frameUrl,info?.pageUrl,tab?.url].some(isCompanionUrl);
}

export async function forwardPdfSelection(tab,info,mode){
  if(!Number.isInteger(tab?.id)||!isCompanionTab(tab,info))return false;
  const selection=typeof info?.selectionText==='string'?info.selectionText.trim().slice(0,6000):'';
  try{
    const result=await chrome.runtime.sendMessage(COMPANION_ID,{
      type:'lexi-pdf-context-menu',tabId:tab.id,mode:mode==='sentence'?'sentence':'word',selection
    });
    return result?.ok===true;
  }catch{return false;}
}
