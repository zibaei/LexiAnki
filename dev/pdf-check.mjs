import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url);
const {PDFDocument,StandardFonts}=require('pdf-lib');
const p=await PDFDocument.create();
const page=p.addPage([600,800]);
const font=await p.embedFont(StandardFonts.Helvetica);
page.drawText('The word resilience is useful.',{x:50,y:750,size:16,font});
const data=await p.save();
try{
 const canvas=require('@napi-rs/canvas');
 for(const k of ['DOMMatrix','ImageData','Path2D'])if(canvas[k])globalThis[k]=canvas[k];
}catch{}
try{
 const m=await import('../vendor/pdfjs/pdf.min.mjs');
 m.GlobalWorkerOptions.workerSrc=new URL('../vendor/pdfjs/pdf.worker.min.mjs',import.meta.url).href;
 const task=m.getDocument({data,isEvalSupported:false,useWasm:false,standardFontDataUrl:fileURLToPath(new URL('../vendor/pdfjs/standard_fonts/',import.meta.url))});
 const doc=await task.promise;const content=await (await doc.getPage(1)).getTextContent();
 assert.equal(doc.numPages,1);assert.ok(content.items.map(x=>x.str).join(' ').includes('resilience'));await task.destroy();
 console.log('Bundled PDF.js parser extracted selectable text from a generated PDF.');
}catch(e){console.error(e.message||String(e));process.exitCode=1;}
