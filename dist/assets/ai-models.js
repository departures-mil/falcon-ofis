/* Belge okuma modelleri. Uygulamalar kendi sağlayıcı erişimini ve fatura kurallarını yönetir. */
(function (g) {
  'use strict';
  var FC = g.FC = g.FC || {};
  var preferred = 'gemini-4-hydrogen';
  var fallback = Object.freeze(['gemini-flash-latest', 'gemini-pro-latest']);
  var languages = Object.freeze(['tr', 'en', 'ar']);

  function geminiCandidates(available) {
    var candidates = new Set(Array.isArray(available) ? available : []);
    var selected = [preferred].concat(fallback);
    // Herhangi bir sağlayıcı modelini otomatik seçme. Bunlar PDF/görsel belge girişini destekleyen modellerdir.
    ['gemini-4-neon', 'gemini-4-carbon', 'gemini-3.8-flash'].forEach(function (name) {
      if (candidates.has(name)) selected.push(name);
    });
    return selected;
  }

  function offlineOptions(host) {
    return { langs: languages.slice(), quality: host === 'android' ? 'hizli' : 'kaliteli' };
  }

  var translateOnline = Object.freeze([
    Object.freeze({ id: 'deepseek', provider: 'deepseek', api: 'openai-chat', url: 'https://api.blackrock.build/v1/chat/completions',
      model: 'DeepSeek-V4.1-Flash-1214-UNCENSORED', urlSetting: 'ai_deepseek_url',
      keySettings: Object.freeze(['ai_deepseek_key', 'ai_deepseek_api_key', 'ai_blackrock_key', 'ai_online_key', 'ai_api_key']), timeout: 60000 }),
    Object.freeze({ id: 'qwen', provider: 'qwen', api: 'openai-chat', url: 'https://api.blackrock.build/v1/chat/completions',
      model: 'Qwen-4-35B-A3B-Abliterated', urlSetting: 'ai_qwen_url',
      keySettings: Object.freeze(['ai_qwen_key', 'ai_qwen_api_key', 'ai_blackrock_key', 'ai_online_key', 'ai_api_key']), timeout: 60000 })
  ]);
  var translateLocal = Object.freeze({ id: 'qwen-local', provider: 'vscode-local', api: 'openai-chat', model: 'qwen3.5-9b',
    urls: Object.freeze(['http://127.0.0.1:18234/v1/chat/completions']), key: '', timeout: 90000 });

  FC.aiModels = Object.freeze({
    document: Object.freeze({
      online: Object.freeze({ provider: 'gemini', preferred: preferred, candidates: geminiCandidates }),
      offline: Object.freeze({ engine: 'PP-OCRv5', fallback: 'Tesseract', options: offlineOptions })
    }),
    translate: Object.freeze({
      order: Object.freeze(['selected', 'deepseek', 'qwen', 'qwen3.5-9b@127.0.0.1:18234', 'on-device']),
      online: translateOnline,
      local: translateLocal,
      onDevice: Object.freeze({ engine: 'FCYZ', ready: Object.freeze(['mt', 'llm']) })
    })
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
