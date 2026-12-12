import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  detectBrowserLanguage,
  normalizeLanguagePreference,
  resolveAppLanguage,
  resolveInitialLanguagePreference
} from '../src/locales/language.js';
import React, { act } from 'react';
import { JSDOM } from 'jsdom';
import { LanguageProvider, useLanguage } from '../src/context/LanguageContext';
import { SecuritySettings, DEFAULT_SECURITY_CONFIG } from '../src/components/SecuritySettings';

test('1. detectBrowserLanguage inspects preferred languages according to specifications', () => {
  // If any preferred language starts with 'ko', return 'ko'
  assert.equal(detectBrowserLanguage(['ko-KR', 'en-US']), 'ko');
  assert.equal(detectBrowserLanguage(['ko']), 'ko');

  // If it starts with 'en', return 'en'
  assert.equal(detectBrowserLanguage(['en-US', 'ko-KR']), 'en');
  assert.equal(detectBrowserLanguage(['en-GB']), 'en');

  // Skips non-supported languages and picks first matching
  assert.equal(detectBrowserLanguage(['fr-CA', 'en-US', 'ko-KR']), 'en');
  assert.equal(detectBrowserLanguage(['ja-JP', 'ko-KR']), 'ko');

  // Default fallback: 'ko' when unsupported or empty
  assert.equal(detectBrowserLanguage(['fr-FR', 'de-DE']), 'ko');
  assert.equal(detectBrowserLanguage([]), 'ko');
});

test('2. Integrated mode handling: AUTO vs manual pin', () => {
  // When set to 'auto', resolve dynamically using detectBrowserLanguage
  assert.equal(resolveAppLanguage('auto', ['en-US']), 'en');
  assert.equal(resolveAppLanguage('auto', ['ko-KR']), 'ko');
  assert.equal(resolveAppLanguage('auto', ['es-ES']), 'ko');

  // Legacy 'system' compatibility
  assert.equal(resolveAppLanguage('system', ['en-US']), 'en');
  assert.equal(resolveAppLanguage('system', ['ko-KR']), 'ko');

  // When explicitly pinned to 'ko' or 'en', override browser settings
  assert.equal(resolveAppLanguage('ko', ['en-US']), 'ko');
  assert.equal(resolveAppLanguage('en', ['ko-KR']), 'en');
});

test('3. Initial preference resolution and normalization', () => {
  assert.equal(resolveInitialLanguagePreference(null, 'KR'), 'ko');
  assert.equal(resolveInitialLanguagePreference(null, 'ENG'), 'en');
  assert.equal(resolveInitialLanguagePreference(null, null), 'auto');
  assert.equal(resolveInitialLanguagePreference('auto', 'ENG'), 'auto');
  assert.equal(resolveInitialLanguagePreference('system', 'ENG'), 'auto');
  assert.equal(resolveInitialLanguagePreference('ko', 'ENG'), 'ko');
  assert.equal(resolveInitialLanguagePreference('en', 'KR'), 'en');

  assert.equal(normalizeLanguagePreference('auto'), 'auto');
  assert.equal(normalizeLanguagePreference('system'), 'auto');
  assert.equal(normalizeLanguagePreference('ko'), 'ko');
  assert.equal(normalizeLanguagePreference('en'), 'en');
  assert.equal(normalizeLanguagePreference('invalid'), 'auto');
});

test('4. App.tsx and LanguageContext integrate languagechange listener and document.documentElement.lang sync', () => {
  const appPath = path.resolve('./src/App.tsx');
  const contextPath = path.resolve('./src/context/LanguageContext.tsx');
  const appContent = fs.readFileSync(appPath, 'utf-8');
  const contextContent = fs.readFileSync(contextPath, 'utf-8');

  // App.tsx uses useLanguage hook and registers languagechange listener
  assert.ok(appContent.includes('useLanguage'), 'App.tsx must consume useLanguage hook');
  assert.ok(appContent.includes('document.documentElement.lang = language'), 'App.tsx must sync html lang attribute');
  assert.ok(appContent.includes("addEventListener('languagechange'"), 'App.tsx must register languagechange listener');

  // LanguageContext listens to languagechange and synchronizes html lang tag
  assert.ok(contextContent.includes("window.addEventListener('languagechange'"), 'LanguageContext must listen to languagechange');
  assert.ok(contextContent.includes('document.documentElement.lang = language'), 'LanguageContext must sync html lang tag');
});

test('security settings update labels and the confirmation keyword when language changes', async () => {
  const dom = new JSDOM('<!doctype html><body><div id="root"></div></body>', { url: 'http://localhost/' });
  const previousGlobals = new Map<string, PropertyDescriptor | undefined>();
  const globals = {
    window: dom.window,
    document: dom.window.document,
    localStorage: dom.window.localStorage,
    HTMLElement: dom.window.HTMLElement,
    Node: dom.window.Node,
    getComputedStyle: dom.window.getComputedStyle.bind(dom.window),
    IS_REACT_ACT_ENVIRONMENT: true,
  };
  for (const [key, value] of Object.entries(globals)) {
    previousGlobals.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  }
  const { createRoot } = await import('react-dom/client');
  localStorage.setItem('aipodium_language', 'ko');
  const root = createRoot(document.querySelector('#root')!);
  const SwitchLanguage = () => {
    const { setPreference } = useLanguage();
    return React.createElement('button', { id: 'switch-language', onClick: () => setPreference('en') }, 'English');
  };
  try {
    await act(async () => root.render(React.createElement(LanguageProvider, null,
      React.createElement(SwitchLanguage),
      React.createElement(SecuritySettings, {
        securityConfig: DEFAULT_SECURITY_CONFIG,
        onUpdateSecurityConfig: () => {},
        currentApiKey: '',
        onUpdateApiKey: () => {},
        currentEndpoint: '',
        onUpdateEndpoint: () => {},
        onToast: () => {},
        onWipeAllData: () => {},
      })
    )));
    assert.ok(document.body.textContent?.includes('저장소 암호화'));
    await act(async () => document.querySelector<HTMLButtonElement>('[title="데이터 영구 삭제"]')!.click());
    const input = document.querySelector<HTMLInputElement>('input[placeholder="초기화"]')!;
    assert.ok(input);
    const setInputValue = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value')!.set!;
    await act(async () => {
      setInputValue.call(input, '초기화');
      input.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    });
    await act(async () => document.querySelector<HTMLButtonElement>('#switch-language')!.click());
    assert.ok(document.body.textContent?.includes('Storage encryption'));
    assert.ok(document.querySelector('input[placeholder="RESET"]'));
    assert.ok(document.body.textContent?.includes('RESET'));
    const executeButton = [...document.querySelectorAll('button')].find((button) => button.textContent?.includes('Delete permanently'));
    assert.ok(executeButton?.disabled);
    await act(async () => {
      setInputValue.call(input, 'RESET');
      input.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    });
    assert.equal(executeButton.disabled, false);
  } finally {
    await act(async () => root.unmount());
    dom.window.close();
    for (const [key, descriptor] of previousGlobals) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
});

