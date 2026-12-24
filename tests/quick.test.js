import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULTS} from '../src/core.js';
import {makeEntry,translateEntry,saveNote} from '../src/quick.js';

test('quick sentence selection',()=>{
 const c={selected:'cat',block:'A cat runs. Next sentence.',offset:2,url:'https://example.com'};
 assert.equal(makeEntry(c,'sentence').text,'A cat runs.');
 assert.equal(makeEntry(c,'word').translation,'');
});
test('translation with optional context and manual fallback',async()=>{
 const entry=makeEntry({selected:'cat',block:'A cat runs.'},'word');
 const calls=[];
 const provider=async(text)=>{calls.push(text);return 'ترجمه';};
 const result=await translateEntry({...DEFAULTS,translateContext:true},entry,provider);
 assert.equal(result.translation,'ترجمه');assert.equal(result.contextTranslation,'ترجمه');
 assert.deepEqual(calls,['cat','A cat runs.']);
 assert.equal((await translateEntry({...DEFAULTS,provider:'manual'},entry,provider)).translation,'');
});
test('real addNote error passes through and duplicate guard retained',async()=>{
 const entry={...makeEntry({selected:'cat'},'word'),translation:'گربه'};
 const calls=[];
 const invoke=async(action,params)=>{calls.push(action);if(action==='modelFieldNames')return ['Front','Back'];assert.equal(params.note.options.allowDuplicate,false);return 123;};
 assert.equal(await saveNote(DEFAULTS,entry,invoke),123);
 assert.deepEqual(calls,['modelFieldNames','addNote']);
 await assert.rejects(saveNote(DEFAULTS,entry,async(action)=>{if(action==='modelFieldNames')return ['Front','Back'];throw new Error('duplicate');}),/duplicate/);
});
test('PDF source is retained without a filesystem URL',async()=>{
 const entry={...makeEntry({selected:'resilience',block:'Resilience matters.',sourceLabel:'Book <draft>.pdf — page 7'},'word'),translation:'Persian text'};
 let note;
 await saveNote(DEFAULTS,entry,async(action,params)=>{
  if(action==='modelFieldNames')return ['Front','Back'];
  note=params.note;return 101;
 });
 assert.ok(note.fields.Back.includes('Book &lt;draft&gt;.pdf — page 7'));
 assert.ok(!note.fields.Back.includes('file://'));
});
