import test from 'node:test';
import assert from 'node:assert/strict';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { JSDOM } from 'jsdom';
import { LanguageProvider } from '../src/context/LanguageContext';
import { PreferencesModal, DEFAULT_PREFERENCES } from '../src/components/PreferencesModal';

test('selected tab persists when props update while the modal is open', async () => {
  const dom = new JSDOM('<!doctype html><body><div id="root"></div></body>', { url: 'http://localhost/' });
  const globals: Record<string, unknown> = {
    window: dom.window,
    document: dom.window.document,
    navigator: dom.window.navigator,
    localStorage: dom.window.localStorage,
    HTMLElement: dom.window.HTMLElement,
    Node: dom.window.Node,
    getComputedStyle: dom.window.getComputedStyle.bind(dom.window),
    IS_REACT_ACT_ENVIRONMENT: true,
  };
  const previous = new Map<string, PropertyDescriptor | undefined>();
  for (const [key, value] of Object.entries(globals)) {
    previous.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  }

  const root = createRoot(document.querySelector('#root')!);
  const render = (props: Record<string, unknown>) =>
    root.render(React.createElement(LanguageProvider, null, React.createElement(PreferencesModal, {
      isOpen: true,
      onClose: () => {},
      onSave: () => {},
      preferences: { ...DEFAULT_PREFERENCES },
      ...props,
    } as React.ComponentProps<typeof PreferencesModal>)));

  try {
    await act(async () => { render({}); });
    const sidebarButtons = () =>
      Array.from(document.querySelectorAll<HTMLButtonElement>('#preferences-modal-container .sm\\:flex button'));
    const buttons = sidebarButtons();
    assert.ok(buttons.length > 1);
    const target = buttons[buttons.length - 1];
    const label = target.textContent;

    await act(async () => { target.click(); });
    const isActive = () => sidebarButtons().find((b) => b.textContent === label)!.className.includes('font-medium');
    assert.ok(isActive());

    await act(async () => {
      render({
        preferences: { ...DEFAULT_PREFERENCES },
        initialDiscoveredModels: [{ id: 'm1', name: 'Model 1' }],
      });
    });
    await act(async () => {
      render({
        preferences: { ...DEFAULT_PREFERENCES },
        initialDiscoveredModels: [{ id: 'm2', name: 'Model 2' }],
      });
    });
    assert.ok(isActive(), 'tab must not snap back after prop updates');
  } finally {
    await act(async () => { root.unmount(); });
    for (const [key, desc] of previous) {
      if (desc) Object.defineProperty(globalThis, key, desc);
      else delete (globalThis as Record<string, unknown>)[key];
    }
  }
});
