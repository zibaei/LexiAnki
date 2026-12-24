export const DEFAULTS = {
  provider: 'mymemory', endpoint: '', translateContext: false, deck: 'English Vocabulary',
  model: 'Basic', frontField: 'Front', backField: 'Back'
};
export const escapeHtml = s => String(s ?? '').replace(/[&<>"']/g, c =>
  ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
export function sentenceAt(block, selection, offset = -1) {
  const clean = s => s.trim().replace(/\s+/g,' ');
  if (!block || !selection) return clean(selection || '');
  const i = offset >= 0 ? offset : block.indexOf(selection);
  if (i < 0) return clean(selection);
  const end = i + selection.length;
  const segments = [...new Intl.Segmenter('en',{granularity:'sentence'}).segment(block)];
  const matching = segments.filter(s=>s.index < end && s.index+s.segment.length > i);
  return clean(matching.map(s=>s.segment).join('') || selection);
}
export function normalizeEndpoint(value) {
  const url = new URL(value);
  if (!(url.protocol==='https:' || (url.protocol==='http:' && ['localhost','127.0.0.1'].includes(url.hostname)))) {
    throw new Error('Use an HTTPS URL or a local HTTP URL.');
  }
  if (url.username || url.password) throw new Error('Do not put credentials in the URL.');
  return url;
}
export function composeNote(settings, entry) {
  const front=entry.text.trim(), translation=entry.translation.trim();
  if (!front || !translation) throw new Error('Enter the source text and translation.');
  if (settings.frontField === settings.backField) throw new Error('The front and back fields must be different.');
  const context=entry.context.trim(), contextTr=entry.contextTranslation.trim();
  const lines=[`<div dir="auto" style="font-size:1.15em">${escapeHtml(translation)}</div>`];
  if (context && context!==front) lines.push(`<div dir="ltr" style="margin-top:12px">${escapeHtml(context)}</div>`);
  if (contextTr && context!==front) lines.push(`<div dir="auto">${escapeHtml(contextTr)}</div>`);
  if (entry.sourceLabel) lines.push(`<div style="margin-top:12px">Source: ${escapeHtml(entry.sourceLabel)}</div>`);
  if (entry.source) {
    try {
      const url=new URL(entry.source);
      if (['https:','http:'].includes(url.protocol)) lines.push(`<div style="margin-top:12px"><a href="${escapeHtml(url.href)}">Source</a></div>`);
    } catch {}
  }
  return {deckName:settings.deck,modelName:settings.model,
    fields:{[settings.frontField]:escapeHtml(front),[settings.backField]:lines.join('')},
    options:{allowDuplicate:false,duplicateScope:'deck'},tags:['lexianki',entry.mode==='sentence'?'sentence':'word']};
}
