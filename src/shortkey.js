// Runs in the page's isolated extension world only after explicit permission.
(()=>{
  if(globalThis.__lexiShortKeyInstalled)return;
  globalThis.__lexiShortKeyInstalled=true;
  let enabled=false;
  chrome.storage.local.get({shortWordEnabled:false}).then(s=>{enabled=s.shortWordEnabled;}).catch(()=>{enabled=false;});
  chrome.storage.onChanged.addListener((changes,area)=>{if(area==='local'&&changes.shortWordEnabled)enabled=changes.shortWordEnabled.newValue===true;});
  document.addEventListener('keydown',event=>{
    if(!enabled||!event.isTrusted||event.repeat||event.isComposing||!event.shiftKey||event.ctrlKey||event.altKey||event.metaKey||event.code!=='KeyW')return;
    if(document.getElementById('lexianki-quick-popup'))return;
    const editable=element=>element?.isContentEditable||['INPUT','TEXTAREA','SELECT'].includes(element?.tagName)||element?.getAttribute?.('role')==='textbox';
    if(editable(document.activeElement)||event.composedPath().some(editable))return;
    if(!window.getSelection()?.toString().trim())return;
    try{
      if(!chrome.runtime?.id){enabled=false;return;}
      const request=chrome.runtime.sendMessage({type:'lexi-short-word'});
      event.preventDefault();
      event.stopPropagation();
      Promise.resolve(request).catch(()=>{enabled=false;});
    }catch{enabled=false;}
  },true);
})();
