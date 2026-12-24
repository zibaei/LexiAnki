import {DEFAULTS,normalizeEndpoint} from './core.js';
import {anki} from './anki.js';
const $=id=>document.getElementById(id);
const values=await chrome.storage.local.get(DEFAULTS);
for(const key of Object.keys(DEFAULTS)) { if(typeof DEFAULTS[key]==='boolean') $(key).checked=values[key]; else $(key).value=values[key]; }
$('origin').textContent=location.origin;
function update(){$('custom').hidden=$('provider').value!=='custom';}
$('provider').onchange=update;update();
function status(msg,error=false){$('status').textContent=msg;$('status').classList.toggle('error',error);}
$('authorize').onclick=async()=>{
  try{
    const url=normalizeEndpoint($('endpoint').value);
    const origin=url.protocol+'//'+url.hostname+'/*';
    const ok=await chrome.permissions.request({origins:[origin]});
    status(ok?'Permission granted.':'Permission denied.',!ok);
  }catch(e){status(e.message,true);}
};
function fill(id,items){$(id).replaceChildren(...items.map(x=>{const el=document.createElement('option');el.value=x;return el;}));}
$('test').onclick=async()=>{
  try{const [version,decks,models]=await Promise.all([anki('version'),anki('deckNames'),anki('modelNames')]);
    fill('decks',decks);fill('models',models);status('AnkiConnect v'+version+' connected.');
  }catch(e){status(e.message,true);}
};
$('save').onclick=async()=>{
  try{
    const config=Object.fromEntries(Object.keys(DEFAULTS).map(key=>[key,typeof DEFAULTS[key]==='boolean'?$(key).checked:$(key).value.trim()]));
    if(config.provider==='custom')normalizeEndpoint(config.endpoint);
    if(!config.deck||!config.model||!config.frontField||!config.backField||config.frontField===config.backField)throw new Error('Specify a deck, note type, and two different fields.');
    await chrome.storage.local.set(config);status('Settings saved.');
  }catch(e){status(e.message,true);}
};

const shortScriptId='lexianki-short-word';
const shortOrigins=['https://*/*','http://*/*'];
async function refreshShort(){
  const {shortWordEnabled}=await chrome.storage.local.get({shortWordEnabled:false});
  const registered=await chrome.scripting.getRegisteredContentScripts({ids:[shortScriptId]});
  $('shortStatus').textContent=shortWordEnabled&&registered.length?'Enabled — reload the page to use it.':'Disabled';
}
$('enableShort').onclick=async()=>{
  try{
    if(!await chrome.permissions.request({origins:shortOrigins})){status('Permission denied. The original shortcut is still available.');return;}
    const scripts=await chrome.scripting.getRegisteredContentScripts({ids:[shortScriptId]});
    if(!scripts.length)await chrome.scripting.registerContentScripts([{
      id:shortScriptId,js:['src/shortkey.js'],matches:shortOrigins,allFrames:true,runAt:'document_idle',persistAcrossSessions:true
    }]);
    await chrome.storage.local.set({shortWordEnabled:true});
    await refreshShort();status('Shift+W enabled. Reload the page you are reading.');
  }catch(e){status(e.message,true);}
};
$('disableShort').onclick=async()=>{
  try{
    await chrome.storage.local.set({shortWordEnabled:false});
    const scripts=await chrome.scripting.getRegisteredContentScripts({ids:[shortScriptId]});
    if(scripts.length)await chrome.scripting.unregisterContentScripts({ids:[shortScriptId]});
    await refreshShort();status('Shift+W disabled.');
  }catch(e){status(e.message,true);}
};
refreshShort().catch(e=>status(e.message,true));
// Old versions may have stored quickSave:true; remove it rather than honor it.
chrome.storage.local.remove('quickSave').catch(()=>{});
