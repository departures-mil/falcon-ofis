'use strict';

function studioEndpoint(config) {
  if (!config?.enabled || config.preferLocal === false) return null;
  const url = new URL(config.endpoint || 'http://127.0.0.1:1234/v1');
  if (url.protocol !== 'http:' || !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) || url.username || url.password) return null;
  return url;
}
async function studioCatalog(server, request) {
  const res = await request(new URL('/api/v1/models', server), { signal: AbortSignal.timeout(900), redirect: 'error' });
  return res.ok ? (await res.json()).models : [];
}
async function studioMessage(server, model, body, request, timeout) {
  body.model = model.loaded_instances?.[0]?.id || model.key;
  if (!model.loaded_instances?.length) body.context_length = 4096;
  if (model.capabilities?.reasoning?.allowed_options?.includes('off')) body.reasoning = 'off';
  const result = await request(new URL('/api/v1/chat', server), {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeout), redirect: 'error'
  });
  if (!result.ok) return '';
  const { output } = await result.json();
  return output?.filter(item => item.type === 'message').map(item => item.content).join('').trim() || '';
}

// PDF görüntüsü yalnız bu bilgisayardaki LM Studio'ya gider.
async function readLocalInvoice(config, { image, prompt } = {}, request = fetch) {
  if (!config?.enabled || config.preferLocal === false || typeof image !== 'string' ||
      image.length > 6000000 || !/^data:image\/(?:jpeg|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(image) ||
      typeof prompt !== 'string' || prompt.length > 6000) return null;
  try {
    const server = studioEndpoint(config);
    if (!server) return null;
    const models = await studioCatalog(server, request);
    const preferred = config.tasks?.invoiceVision ?? config.tasks?.vision ?? ['qwen3.5-9b'];
    const model = (Array.isArray(preferred) ? preferred : [preferred]).map(key =>
      models?.find(entry => entry.key === key && entry.capabilities?.vision)).find(Boolean);
    if (!model) return null;
    const body = {
      model: model.key, temperature: 0, max_output_tokens: 1800, store: false,
      system_prompt: prompt, input: [{ type: 'image', data_url: image }, { type: 'text', content: 'Return the invoice JSON.' }]
    };
    const text = await studioMessage(server, model, body, request, 45000);
    if (!text || text.indexOf('{') < 0 || text.lastIndexOf('}') < 0) return null;
    return { data: JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)), model: model.display_name || model.key };
  } catch (_) {
    return null;
  }
}
async function answerLocalAssistant(config, { question, language } = {}, request = fetch) {
  if (typeof question !== 'string' || !question.trim() || question.length > 4000) return null;
  try {
    const server = studioEndpoint(config);
    if (!server) return null;
    const models = await studioCatalog(server, request);
    const preferred = config.tasks?.assistant || config.tasks?.text || ['qwen3.5-9b'];
    const model = (Array.isArray(preferred) ? preferred : [preferred]).map(key =>
      models?.find(entry => entry.type === 'llm' && entry.key === key)).find(Boolean);
    if (!model) return null;
    const lang = { tr: 'Turkish', en: 'English', ar: 'Modern Standard Arabic' }[language] || 'Turkish';
    const text = await studioMessage(server, model, {
      input: question, store: false, temperature: 0.2, max_output_tokens: 480,
      system_prompt: 'You are the local Falcon Ofis assistant. Answer general questions clearly in ' + lang +
        '. You have no access to company records, balances, exchange rates or the internet in this mode. Never guess them or claim you performed actions. If a question requires records, explain what information is needed.'
    }, request, 24000);
    return text ? { text, model: model.display_name || model.key } : null;
  } catch (_) {
    return null;
  }
}
module.exports = { readLocalInvoice, answerLocalAssistant };
