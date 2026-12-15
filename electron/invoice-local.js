'use strict';

// PDF görüntüsü yalnız bu bilgisayardaki LM Studio'ya gider.
async function readLocalInvoice(config, { image, prompt } = {}, request = fetch) {
  if (!config?.enabled || config.preferLocal === false || typeof image !== 'string' ||
      image.length > 6000000 || !/^data:image\/(?:jpeg|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(image) ||
      typeof prompt !== 'string' || prompt.length > 6000) return null;
  try {
    const server = new URL(config.endpoint || 'http://127.0.0.1:1234/v1');
    if (server.protocol !== 'http:' || !['127.0.0.1', 'localhost', '[::1]'].includes(server.hostname) ||
        server.username || server.password) return null;
    const catalog = await request(new URL('/api/v1/models', server), { signal: AbortSignal.timeout(900), redirect: 'error' });
    if (!catalog.ok) return null;
    const { models } = await catalog.json();
    const preferred = config.tasks?.invoiceVision ?? config.tasks?.vision ?? ['qwen3.5-9b'];
    const model = (Array.isArray(preferred) ? preferred : [preferred]).map(key =>
      models?.find(entry => entry.key === key && entry.capabilities?.vision)).find(Boolean);
    if (!model) return null;
    const body = {
      model: model.key, temperature: 0, max_output_tokens: 1800, store: false,
      system_prompt: prompt, input: [{ type: 'image', data_url: image }, { type: 'text', content: 'Return the invoice JSON.' }]
    };
    if (model.loaded_instances?.length) {
      body.model = model.loaded_instances[0].id || model.key;
    } else {
      // Tek sayfalık fatura, modelin çok uzun varsayılan bağlamına ihtiyaç duymaz.
      body.context_length = 4096;
    }
    if (model.capabilities.reasoning?.allowed_options?.includes('off')) body.reasoning = 'off';
    const result = await request(new URL('/api/v1/chat', server), {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      signal: AbortSignal.timeout(45000), redirect: 'error'
    });
    if (!result.ok) return null;
    const { output } = await result.json();
    const text = output?.filter(item => item.type === 'message').map(item => item.content).join('');
    if (!text || text.indexOf('{') < 0 || text.lastIndexOf('}') < 0) return null;
    return { data: JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)), model: model.display_name || model.key };
  } catch (_) {
    return null;
  }
}
module.exports = { readLocalInvoice };
