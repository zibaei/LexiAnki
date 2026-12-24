import {DEFAULTS,sentenceAt,composeNote,normalizeEndpoint} from './core.js';
import {providers,translate} from './providers.js';
import {saveNote} from './quick.js';
const $=id=>document.getElementById(id);
let settings={...DEFAULTS,...await chrome.storage.local.get(DEFAULTS)};
const id=new URL(location.href).searchParams.get('id');
const key='capture:'+id;
const capture=id?(await chrome.storage.session.get(key))[key]:null;
const selection=capture?.selected||'';
const sentence=sentenceAt(capture?.block||'',selection,capture?.offset??-1);
$('mode').value=capture?.mode||'word';
$('text').value=$('mode').value==='sentence'?sentence:selection;
$('context').value=sentence;
$('source').value=/^https?:\/\//i.test(capture?.url||'')?capture.url:'';
$('mode').onchange=()=>{
  if ($('mode').value==='sentence' && $('context').value.trim()) $('text').value=$('context').value;
  else if(selection) $('text').value=selection;
  $('translation').value='';
};
function refreshLabels(){
  $('provider').textContent=providers[settings.provider]?.label||settings.provider;
  $('destination').textContent=settings.deck+' / '+settings.model;
}
refreshLabels();
chrome.storage.onChanged.addListener((_,area)=>{if(area==='local')chrome.storage.local.get(DEFAULTS).then(s=>{settings=s;refreshLabels();});});
function status(msg,error=false){$('status').textContent=msg;$('status').classList.toggle('error',error);}
async function busy(btn,fn){btn.disabled=true;status('Working…');try{await fn();}catch(e){status(e.message||String(e),true);}finally{btn.disabled=false;}}
async function doTranslate(input,output){
  if(settings.provider==='custom'){
    const url=normalizeEndpoint(settings.endpoint);
    const origin=url.protocol+'//'+url.hostname+'/*';
    if(!(await chrome.permissions.contains({origins:[origin]}))) throw new Error('Authorize the provider in Settings first.');
  }
  const result=await translate($(input).value,settings);
  $(output).value=result;status('Translation ready.');
}
$('translate').onclick=()=>busy($('translate'),()=>doTranslate('text','translation'));
$('translateContext').onclick=()=>busy($('translateContext'),()=>doTranslate('context','contextTranslation'));
$('google').onclick=()=>{
  if(!$('text').value.trim())return status('Enter text first.',true);
  const url=new URL('https://translate.google.com/');url.search=new URLSearchParams({sl:'en',tl:'fa',text:$('text').value,op:'translate'});chrome.tabs.create({url:url.href});
};
$('speak').onclick=()=>{
  if(!('speechSynthesis' in window))return status('Speech synthesis is unavailable in this browser.',true);
  const t=new SpeechSynthesisUtterance($('text').value);t.lang='en-US';t.onerror=()=>status('An English voice is unavailable in this browser.',true);
  speechSynthesis.cancel();speechSynthesis.speak(t);
};
$('save').onclick=()=>busy($('save'),async()=>{
  const entry=Object.fromEntries(['mode','text','translation','context','contextTranslation','source'].map(x=>[x,$(x).value]));
  const noteId=await saveNote(settings,entry);
  status('Card saved. Sync Anki to transfer it to your phone. (ID: '+noteId+')');
  if(id)await chrome.storage.session.remove(key);
});
