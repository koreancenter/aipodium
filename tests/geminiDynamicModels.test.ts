import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseGeminiModelsResponse,
  fetchProviderActiveModels,
} from '../src/config/models.config';

test('parseGeminiModelsResponse filters non-chat models and sorts newest stable models first', () => {
  const parsed = parseGeminiModelsResponse([
    {
      name: 'models/text-embedding-004',
      displayName: 'Text Embedding 004',
      supportedGenerationMethods: ['embedContent'],
    },
    {
      name: 'models/gemini-2.0-flash-exp',
      displayName: 'Gemini 2.0 Flash Experimental',
      inputTokenLimit: 1048576,
      supportedGenerationMethods: ['generateContent'],
    },
    {
      name: 'models/gemini-2.5-pro',
      displayName: 'Gemini 2.5 Pro',
      inputTokenLimit: 2097152,
      supportedGenerationMethods: ['generateContent', 'countTokens'],
    },
    {
      name: 'models/gemini-2.5-flash',
      displayName: 'Gemini 2.5 Flash',
      inputTokenLimit: 1048576,
      supportedGenerationMethods: ['generateContent'],
    },
    {
      name: 'models/gemini-2.5-flash-tts',
      displayName: 'Gemini 2.5 Flash TTS',
      supportedGenerationMethods: ['generateContent'],
    },
    {
      name: 'models/gemini-3.0-flash-preview',
      displayName: 'Gemini 3.0 Flash Preview',
      inputTokenLimit: 1048576,
      supportedGenerationMethods: ['generateContent'],
    },
  ]);

  assert.deepEqual(
    parsed.map((m) => m.id),
    [
      'gemini-3.0-flash-preview',
      'gemini-2.5-flash',
      'gemini-2.5-pro',
      'gemini-2.0-flash-exp',
    ]
  );
  assert.equal(parsed[0].name, 'Gemini 3.0 Flash Preview');
  assert.equal(parsed[1].tier, 'Fast');
  assert.equal(parsed[2].tier, 'Pro');
});

test('fetchProviderActiveModels falls back to direct Gemini API when /api/models returns fallback or fails', async () => {
  const originalFetch = globalThis.fetch;
  const calls: string[] = [];

  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    calls.push(url);
    if (url === '/api/models') {
      return new Response(
        JSON.stringify({
          models: [{ id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash' }],
          vendor: 'gemini',
          source: 'fallback',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (url.startsWith('https://generativelanguage.googleapis.com/v1beta/models')) {
      return new Response(
        JSON.stringify({
          models: [
            {
              name: 'models/gemini-3.0-pro-preview',
              displayName: 'Gemini 3.0 Pro Preview',
              inputTokenLimit: 1048576,
              supportedGenerationMethods: ['generateContent'],
            },
            {
              name: 'models/gemini-2.5-flash',
              displayName: 'Gemini 2.5 Flash',
              inputTokenLimit: 1048576,
              supportedGenerationMethods: ['generateContent'],
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return new Response('{}', { status: 404 });
  }) as typeof fetch;

  try {
    const models = await fetchProviderActiveModels('gemini', 'AIzaSyTestKey123');
    assert.equal(calls.length, 2);
    assert.equal(calls[0], '/api/models');
    assert.ok(calls[1].startsWith('https://generativelanguage.googleapis.com/v1beta/models'));
    assert.deepEqual(
      models.map((m) => m.id),
      ['gemini-3.0-pro-preview', 'gemini-2.5-flash']
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
