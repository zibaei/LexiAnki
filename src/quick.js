import {DEFAULTS,composeNote,sentenceAt,normalizeEndpoint} from './core.js';
import {translate} from './providers.js';
import {anki} from './anki.js';

export function makeEntry(capture,mode){
  const selected=(capture.selected||'').trim();
  const context=sentenceAt(capture.block||'',selected,capture.offset??-1);
  return {mode,text:mode==='sentence'?context:selected,context,translation:'',contextTranslation:'',source:capture.url||'',sourceLabel:capture.sourceLabel||''};
}
export async function saveNote(settings,entry,invoke=anki){
  const note=composeNote(settings,entry);
  const fields=await invoke('modelFieldNames',{modelName:settings.model});
  if(!fields.includes(settings.frontField)||!fields.includes(settings.backField))throw new Error('Check the Anki field names in Settings.');
  // addNote enforces allowDuplicate:false and returns the actual reason, rather than a generic preflight error.
  return invoke('addNote',{note});
}
export async function translateEntry(settings,entry,translator=translate){
  if(settings.provider==='manual')return {...entry};
  if(settings.provider==='custom'){
    const url=normalizeEndpoint(settings.endpoint);
    const origin=url.protocol+'//'+url.hostname+'/*';
    if(!(await chrome.permissions.contains({origins:[origin]})))throw new Error('Authorize the custom translation provider in Settings first.');
  }
  const translated={...entry,translation:await translator(entry.text,settings)};
  if(settings.translateContext && entry.context && entry.context!==entry.text){
    try{translated.contextTranslation=await translator(entry.context,settings);}
    catch(e){translated.contextWarning='Context translation unavailable: '+e.message;}
  }
  return translated;
}
export async function getSettings(){return {...DEFAULTS,...await chrome.storage.local.get(DEFAULTS)};}
