import {getDocument,GlobalWorkerOptions,TextLayer} from '../vendor/pdfjs/pdf.min.mjs';
import {makeEntry,translateEntry,getSettings} from './quick.js';
import {showPopup,updatePopup} from './popup.js';

const $=id=>document.getElementById(id);
const vendor=new URL('../vendor/pdfjs/',import.meta.url);
GlobalWorkerOptions.workerSrc=new URL('pdf.worker.min.mjs',vendor).href;
let pdf=null,task=null,workerPort=null,renderTask=null,textLayer=null,documentVersion=0,renderVersion=0;
let name='',pageNumber=1,scale=1,selectionCache=null;
const controls=['prev','page','next','minus','plus','fit','word','sentence'];
const setStatus=(message,error=false)=>{$('status').textContent=message;$('status').classList.toggle('error',error);};
function closePopup(){const host=document.getElementById('lexianki-quick-popup');if(host){host.__lexiCleanup?.();host.remove();}}
function setControls(enabled){
 for(const id of controls) $(id).disabled=!enabled;
 if(enabled){$('prev').disabled=pageNumber<=1;$('next').disabled=pageNumber>=pdf.numPages;}
}
function cancelRender(){renderTask?.cancel();textLayer?.cancel();renderTask=null;textLayer=null;}
async function openFile(file){
 if(!file)return;
 if(file.type!=='application/pdf'&&!file.name.toLowerCase().endsWith('.pdf')){setStatus('Choose a PDF file.',true);return;}
 const version=++documentVersion;renderVersion++;closePopup();cancelRender();selectionCache=null;
 const oldTask=task,oldPort=workerPort;task=null;workerPort=null;GlobalWorkerOptions.workerPort=null;pdf=null;setControls(false);$('sheet').hidden=true;$('empty').hidden=false;
 if(oldTask)await oldTask.destroy().catch(()=>{});
 oldPort?.terminate();
 if(version!==documentVersion)return;
 setStatus('Opening PDF…');
 try{
  const data=new Uint8Array(await file.arrayBuffer());if(version!==documentVersion)return;
  workerPort=new Worker(new URL('pdf.worker.min.mjs',vendor),{type:'module'});
  GlobalWorkerOptions.workerPort=workerPort;
  task=getDocument({data,cMapUrl:new URL('cmaps/',vendor).href,cMapPacked:true,standardFontDataUrl:new URL('standard_fonts/',vendor).href,wasmUrl:new URL('wasm/',vendor).href,iccUrl:new URL('iccs/',vendor).href,isEvalSupported:false,useWasm:false,enableXfa:false});
  const loaded=await task.promise;if(version!==documentVersion)return;
  pdf=loaded;name=file.name;$('filename').textContent=name;document.title=name+' — LexiAnki';
  pageNumber=1;$('page').max=pdf.numPages;$('count').textContent='/ '+pdf.numPages;
  const first=await pdf.getPage(1);if(version!==documentVersion)return;
  scale=Math.min(1.5,Math.max(.5,($('viewer').clientWidth-48)/first.getViewport({scale:1}).width));
  await renderPage();
 }catch(e){if(version===documentVersion){setStatus('Could not open PDF: '+(e.message||String(e)),true);setControls(false);}}
}
async function renderPage(){
 if(!pdf)return;
 const version=++renderVersion;cancelRender();closePopup();selectionCache=null;setControls(false);
 $('page').value=pageNumber;$('zoom').textContent=Math.round(scale*100)+'%';
 setStatus('Rendering page '+pageNumber+'…');
 try{
  const page=await pdf.getPage(pageNumber);if(version!==renderVersion)return;
  const viewport=page.getViewport({scale});
  const canvas=document.createElement('canvas'),layer=document.createElement('div');layer.className='textLayer';
  const dpr=Math.min(window.devicePixelRatio||1,2);
  canvas.width=Math.ceil(viewport.width*dpr);canvas.height=Math.ceil(viewport.height*dpr);
  canvas.style.width=viewport.width+'px';canvas.style.height=viewport.height+'px';
  const sheet=$('sheet');sheet.style.width=viewport.width+'px';sheet.style.height=viewport.height+'px';
  sheet.style.setProperty('--total-scale-factor',String(viewport.scale*(viewport.userUnit||1)));
  sheet.style.setProperty('--scale-round-x','1px');sheet.style.setProperty('--scale-round-y','1px');
  sheet.replaceChildren(canvas,layer);$('empty').hidden=true;sheet.hidden=false;
  renderTask=page.render({canvas,viewport,transform:dpr===1?undefined:[dpr,0,0,dpr,0,0]});
  await renderTask.promise;if(version!==renderVersion)return;
  const content=await page.getTextContent();if(version!==renderVersion)return;
  layer.dataset.pageText=content.items.map(item=>item.str??'').join(' ').replace(/\s+/g,' ').trim();
  textLayer=new TextLayer({textContentSource:content,container:layer,viewport});
  await textLayer.render();if(version!==renderVersion)return;
  const hasText=Boolean(layer.dataset.pageText);
  setControls(true);setStatus(hasText?'Page '+pageNumber+' of '+pdf.numPages:'This page has no selectable text. Scanned pages need OCR.');
 }catch(e){if(version===renderVersion){setStatus('Could not render page: '+(e.message||String(e)),true);setControls(true);}}
}
function readSelection(){
 const selection=window.getSelection();
 if(!selection?.rangeCount||!selection.toString().trim())return null;
 const range=selection.getRangeAt(0),layer=$('sheet').querySelector('.textLayer');
 if(!layer||!layer.contains(range.startContainer)||!layer.contains(range.endContainer))return null;
 const selected=selection.toString().trim().replace(/\s+/g,' ');
 const rect=range.getBoundingClientRect();
 return {selected,block:layer.dataset.pageText||selected,offset:-1,url:'',sourceLabel:name+' — page '+pageNumber,rect:{left:rect.left,top:rect.top,bottom:rect.bottom}};
}
document.addEventListener('selectionchange',()=>{const data=readSelection();if(data)selectionCache=data;});
async function translateSelection(mode,fromToolbar=false){
 const data=readSelection()||(fromToolbar?selectionCache:null);
 if(!data){setStatus('Select text in the PDF first.',true);return;}
 const id=crypto.randomUUID();let entry=makeEntry(data,mode);
 showPopup(id,data.rect,entry,'Translating…');
 try{
   entry=await translateEntry(await getSettings(),entry);
   updatePopup(id,entry,'ready',entry.translation?(entry.contextWarning||'Translation ready. Review it before saving to Anki.'):'Enter a translation manually.');
 }catch(e){updatePopup(id,entry,'error',e.message||String(e));}
}
function movePage(delta){if(pdf){pageNumber=Math.max(1,Math.min(pdf.numPages,pageNumber+delta));renderPage();}}
function zoom(factor){if(pdf){scale=Math.max(.35,Math.min(3,scale*factor));renderPage();}}
$('file').addEventListener('change',()=>{openFile($('file').files[0]);$('file').value='';});
$('prev').onclick=()=>movePage(-1);$('next').onclick=()=>movePage(1);
$('page').onchange=()=>{if(pdf){pageNumber=Math.max(1,Math.min(pdf.numPages,Math.trunc(Number($('page').value))||1));renderPage();}};
$('minus').onclick=()=>zoom(1/1.2);$('plus').onclick=()=>zoom(1.2);
$('fit').onclick=async()=>{if(pdf){const p=await pdf.getPage(pageNumber);scale=Math.max(.35,Math.min(3,($('viewer').clientWidth-48)/p.getViewport({scale:1}).width));renderPage();}};
$('word').onpointerdown=e=>e.preventDefault();$('sentence').onpointerdown=e=>e.preventDefault();
$('word').onclick=()=>translateSelection('word',true);$('sentence').onclick=()=>translateSelection('sentence',true);
document.addEventListener('keydown',e=>{
 if(e.repeat||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||!e.shiftKey||!['KeyW','KeyS'].includes(e.code))return;
 if(e.composedPath().some(el=>el?.isContentEditable||['INPUT','TEXTAREA','SELECT'].includes(el?.tagName)))return;
 if(document.getElementById('lexianki-quick-popup')||!readSelection())return;
 e.preventDefault();e.stopPropagation();translateSelection(e.code==='KeyW'?'word':'sentence');
},true);
const tab=await chrome.tabs.getCurrent();
chrome.runtime.onMessage.addListener((message,sender)=>{
 if(sender.id===chrome.runtime.id&&message?.type==='lexi-pdf-command'&&message.tabId===tab?.id){
  translateSelection(message.mode==='sentence'?'sentence':'word',Boolean(message.fromToolbar));
 }
});
const viewer=$('viewer');
viewer.addEventListener('dragover',e=>{e.preventDefault();viewer.classList.add('dragover');});
viewer.addEventListener('dragleave',()=>viewer.classList.remove('dragover'));
viewer.addEventListener('drop',e=>{e.preventDefault();viewer.classList.remove('dragover');openFile(e.dataTransfer?.files[0]);});
