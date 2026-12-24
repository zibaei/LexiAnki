// Functions are injected with chrome.scripting.executeScript into an isolated world.
// No page content is inserted as HTML; a closed shadow root limits stylesheet collisions.
export function showPopup(id,rect,entry,status) {
  const prior=document.getElementById('lexianki-quick-popup');
  if(prior){prior.__lexiCleanup?.();prior.remove();}
  const host=document.createElement('div');host.id='lexianki-quick-popup';host.dataset.request=id;
  Object.assign(host.style,{position:'fixed',zIndex:'2147483647',width:'min(365px, calc(100vw - 24px))',left:'12px',top:'12px'});
  const root=host.attachShadow({mode:'closed'});
  const style=document.createElement('style');style.textContent=`
    :host{all:initial}*{box-sizing:border-box} .panel{font:14px/1.6 Vazirmatn,Tahoma,Arial,sans-serif;color:#14233b;background:#fff;border:1px solid #dfe6f1;border-radius:15px;box-shadow:0 12px 40px #17233c36;padding:15px;max-height:min(70vh,560px);overflow:auto}
    .head{display:flex;align-items:center;justify-content:space-between;font-size:13px;font-weight:bold;color:#2456d1}
    .title{font:bold 20px/1.35 Arial,sans-serif;overflow-wrap:anywhere;white-space:pre-wrap;margin:8px 0}
    label{display:block;color:#54647a;font-size:12px;margin:9px 0 3px}textarea{width:100%;resize:vertical;min-height:44px;background:#f4f6fb;padding:8px;border:1px solid #dbe2ed;border-radius:7px;color:#14233b;font:inherit}
    .context{color:#54647a;white-space:pre-wrap;overflow-wrap:anywhere;margin:8px 0;font:13px/1.5 Arial,sans-serif}
    .status{font-size:12px;margin:10px 0 0;color:#2456d1;overflow-wrap:anywhere;white-space:pre-wrap}.status.error{color:#b52832}.status.saved{color:#14794d}
    .row{display:flex;gap:7px;margin-top:12px;flex-wrap:wrap}button{background:white;border:1px solid #dbe2ed;border-radius:7px;padding:7px 10px;color:#14233b;font:13px Tahoma,Arial,sans-serif;cursor:pointer}
    button.primary{background:#2456d1;border-color:#2456d1;color:#fff}button:disabled{opacity:.55;cursor:default}button.close{font:20px/1 Arial;border:0;padding:4px} [hidden]{display:none!important}
  `;
  root.append(style);
  const el=(tag,cls,text)=>{const a=document.createElement(tag);if(cls)a.className=cls;if(text)a.textContent=text;return a;};
  const panel=el('section','panel');panel.dir='ltr';panel.setAttribute('role','dialog');panel.setAttribute('aria-label','LexiAnki');
  const head=el('div','head','LexiAnki');const close=el('button','close','×');close.type='button';close.setAttribute('aria-label','Close');head.append(close);
  const title=el('div','title',entry.text||'No text selected');title.dir='ltr';
  const label=el('label','','Persian translation');let input=el('textarea');input.dir='auto';input.rows=2;input.value=entry.translation||'';input.setAttribute('aria-label','Persian translation');
  const fallbackInput=input;
  // A separate browsing context prevents editing keystrokes from reaching
  // the host page's (e.g. YouTube) keyboard listeners, even in capture phase.
  const editorFrame=el('iframe');editorFrame.title='Edit Persian translation';editorFrame.setAttribute('sandbox','allow-same-origin');editorFrame.hidden=true;
  Object.assign(editorFrame.style,{width:'100%',height:'78px',border:'0',display:'block',borderRadius:'7px'});
  const context=el('div','context',entry.context!==entry.text?entry.context:'');context.dir='ltr';
  const ctxTr=el('div','context',entry.contextTranslation||'');ctxTr.dir='auto';
  const row=el('div','row');const save=el('button','primary','Save to Anki');const listen=el('button','','Pronunciation');const google=el('button','','Google Translate');google.type='button';const cancel=el('button','','Cancel');row.append(save,listen,google,cancel);
  const message=el('div','status',status||'Translating…');message.setAttribute('role','status');
  panel.append(head,title,label,input,editorFrame,context,ctxTr,row,message);root.append(panel);
  const controller=new AbortController();let current={...entry};
  const dismiss=()=>{controller.abort();host.remove();};
  host.__lexiCleanup=()=>controller.abort();
  close.addEventListener('click',dismiss);cancel.addEventListener('click',dismiss);
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){dismiss();}}, {signal:controller.signal});
  // Pointer events crossing the closed shadow root are retargeted to the host;
  // composedPath includes the host for interactions inside the popup.
  document.addEventListener('pointerdown',e=>{
    if(!e.composedPath().includes(host))dismiss();
  },{capture:true,signal:controller.signal});

  save.disabled=true;
  const setState=(next,kind,text)=>{
    current={...next};title.textContent=current.text||'No text selected';input.value=current.translation||'';
    context.textContent=current.context!==current.text?current.context:'';ctxTr.textContent=current.contextTranslation||'';
    message.textContent=text||'';message.className='status '+kind;
    input.disabled=kind==='loading'||kind==='saving'||kind==='saved';
    google.disabled=!current.text.trim();
    save.disabled=kind==='loading'||kind==='saving'||kind==='saved'||!current.text||!input.value.trim();
  };
  host.__lexiUpdate=setState;
  function bindEditor(field){
    field.addEventListener('input',()=>{save.disabled=!current.text||!input.value.trim();},{signal:controller.signal});
    field.addEventListener('keydown',e=>{if(e.key==='Escape')dismiss();else e.stopPropagation();},{signal:controller.signal});
    for(const type of ['keyup','keypress','paste','copy','cut'])field.addEventListener(type,e=>e.stopPropagation(),{signal:controller.signal});
  }
  bindEditor(input);
  // Fallback: also keep editing keys from reaching document-level player hotkeys.
  window.addEventListener('keydown',e=>{
    if(input!==fallbackInput||!e.composedPath().includes(fallbackInput))return;
    if(e.key==='Escape')dismiss();
    e.stopPropagation();
  },{capture:true,signal:controller.signal});
  function initEditor(){
    if(controller.signal.aborted)return;
    try{
      const doc=editorFrame.contentDocument;
      if(!doc?.body)return;
      if(input.ownerDocument===doc&&input.isConnected)return;
      const next=doc.createElement('textarea');
      next.value=input.value;next.disabled=input.disabled;next.dir='auto';next.rows=3;
      next.setAttribute('aria-label','Persian translation');
      Object.assign(doc.documentElement.style,{height:'100%',margin:'0',overflow:'hidden'});
      Object.assign(doc.body.style,{height:'100%',margin:'0',overflow:'hidden'});
      Object.assign(next.style,{boxSizing:'border-box',width:'100%',height:'100%',display:'block',resize:'none',background:'#f4f6fb',color:'#14233b',padding:'8px',border:'1px solid #dbe2ed',borderRadius:'7px',font:'14px/1.6 Vazirmatn,Tahoma,Arial,sans-serif'});
      doc.body.replaceChildren(next);
      input=next;bindEditor(next);
      fallbackInput.hidden=true;editorFrame.hidden=false;
    }catch{ /* Keep the editable textarea fallback on restricted pages. */ }
  }
  editorFrame.addEventListener('load',initEditor,{signal:controller.signal});
  google.onclick=async(event)=>{
    if(!event.isTrusted||!current.text.trim())return;
    try{
      const answer=await chrome.runtime.sendMessage({type:'lexi-google',text:current.text});
      if(!answer?.ok)throw new Error(answer?.error||'Could not open Google Translate.');
      message.textContent='Copy the translation in Google Translate, return to this tab, and paste it here.';
    }catch(e){message.textContent=e.message||String(e);message.className='status error';}
  };
  listen.onclick=()=>{try{const u=new SpeechSynthesisUtterance(current.text);u.lang='en-US';speechSynthesis.cancel();speechSynthesis.speak(u);}catch{message.textContent='Pronunciation is unavailable.';}};
  save.onclick=async(event)=>{
    if(!event.isTrusted||!input.value.trim()||save.disabled)return;
    const updated={...current,translation:input.value};
    setState(updated,'saving','Saving…');
    try{
      const answer=await chrome.runtime.sendMessage({type:'lexi-save',entry:updated});
      if(!answer?.ok)throw new Error(answer?.error||'Connection failed.');
      setState(updated,'saved','✓ Saved to Anki.');
    }catch(e){setState(updated,'error',e.message);}
  };
  document.documentElement.append(host);
  initEditor();
  const width=host.getBoundingClientRect().width,height=host.getBoundingClientRect().height;
  if(rect){
    const x=Math.max(12,Math.min(innerWidth-width-12,rect.left));
    const below=rect.bottom+10,above=rect.top-height-10;
    const y=below+height<=innerHeight-12?below:Math.max(12,above);
    host.style.left=x+'px';host.style.top=y+'px';
  } else {host.style.left=Math.max(12,innerWidth-width-20)+'px';host.style.top='20px';}
  setState(entry,'loading',status||'Translating…');
  return true;
}
export function updatePopup(id,entry,kind,message){
  const host=document.getElementById('lexianki-quick-popup');
  if(host?.dataset.request!==id||typeof host.__lexiUpdate!=='function')return false;
  host.__lexiUpdate(entry,kind,message);return true;
}
