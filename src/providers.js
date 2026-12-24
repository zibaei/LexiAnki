import {normalizeEndpoint} from './core.js';
async function json(url, options={}) {
  const response=await fetch(url,{...options,signal:AbortSignal.timeout(20000),credentials:'omit'});
  if (!response.ok) throw new Error('Service error: HTTP '+response.status);
  return response.json();
}
export const providers={
  mymemory: {
    label:'MyMemory',
    async translate(text) {
      // MyMemory's documented max query size is 500 UTF-8 bytes.
      if (new TextEncoder().encode(text).length>500) throw new Error('MyMemory allows up to 500 bytes per request. Shorten the text.');
      const url=new URL('https://api.mymemory.translated.net/get');
      url.search=new URLSearchParams({q:text,langpair:'en|fa'}).toString();
      const data=await json(url);
      if (Number(data.responseStatus)!==200 || !data.responseData?.translatedText || data.quotaFinished) {
        throw new Error('Translation unavailable or the free quota has been exhausted.');
      }
      return data.responseData.translatedText;
    }
  },
  custom:{
    label:'Custom JSON',
    async translate(text, settings) {
      const url=normalizeEndpoint(settings.endpoint);
      const data=await json(url.href,{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({text,source:'en',target:'fa'})});
      if(typeof data.translation!=='string' || !data.translation.trim()) throw new Error('Response must contain a translation string.');
      return data.translation;
    }
  },
  manual:{label:'Manual',async translate(){throw new Error('Enter the translation manually.');}}
};
export async function translate(text, settings) {
  if(!text.trim()) throw new Error('Enter text first.');
  if(!Object.hasOwn(providers,settings.provider)) throw new Error('Unknown provider.');
  return providers[settings.provider].translate(text.trim(),settings);
}
