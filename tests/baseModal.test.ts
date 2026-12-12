import test from 'node:test';
import assert from 'node:assert/strict';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { JSDOM } from 'jsdom';
import { BaseModal } from '../src/components/ui/BaseModal';

test('modal labels, dismissal, nesting, and focus restoration', async () => {
  const dom = new JSDOM('<!doctype html><body><button id="trigger">Open</button><div id="root"></div></body>', {
    url: 'http://localhost/',
  });
  const previousGlobals = new Map<string, PropertyDescriptor | undefined>();
  const globals = {
    window: dom.window,
    document: dom.window.document,
    HTMLElement: dom.window.HTMLElement,
    Node: dom.window.Node,
    getComputedStyle: dom.window.getComputedStyle.bind(dom.window),
    IS_REACT_ACT_ENVIRONMENT: true,
  };
  for (const [key, value] of Object.entries(globals)) {
    previousGlobals.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  }

  const trigger = document.querySelector<HTMLButtonElement>('#trigger')!;
  const root = createRoot(document.querySelector('#root')!);
  let outerOpen = true;
  let innerOpen = false;
  let outerCloses = 0;
  let innerCloses = 0;

  const render = () => root.render(outerOpen ? React.createElement(React.StrictMode, null, React.createElement(BaseModal, {
    titleId: 'outer-title',
    onClose: () => { outerOpen = false; outerCloses++; render(); },
    children: [
      React.createElement('h2', { id: 'outer-title', key: 'title' }, 'Outer'),
      React.createElement('button', { id: 'initial-focus', key: 'initial', autoFocus: true }, 'Initial'),
      React.createElement('button', { id: 'inner-trigger', key: 'trigger', onClick: () => { innerOpen = true; render(); } }, 'Open inner'),
      innerOpen && React.createElement(BaseModal, {
        key: 'inner',
        titleId: 'inner-title',
        nested: true,
        onClose: () => { innerOpen = false; innerCloses++; render(); },
        children: React.createElement('h2', { id: 'inner-title' }, 'Inner'),
      }),
    ],
  })) : null);

  try {
    trigger.focus();
    await act(async () => render());
    const outer = document.querySelector<HTMLElement>('[aria-labelledby="outer-title"]')!;
    assert.equal(outer.getAttribute('role'), 'dialog');
    assert.equal(outer.getAttribute('aria-modal'), 'true');
    assert.equal(document.activeElement, document.querySelector('#initial-focus'));

    const innerTrigger = document.querySelector<HTMLButtonElement>('#inner-trigger')!;
    innerTrigger.focus();
    await act(async () => innerTrigger.click());
    const inner = document.querySelector<HTMLElement>('[aria-labelledby="inner-title"]')!;
    outer.parentElement!.style.zIndex = '40';
    inner.parentElement!.style.zIndex = '41';
    assert.equal(document.activeElement, inner);

    await act(async () => inner.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })));
    assert.equal(innerCloses, 1);
    assert.equal(outerCloses, 0);
    assert.equal(document.activeElement, innerTrigger);

    await act(async () => outer.click());
    assert.equal(outerCloses, 0);
    await act(async () => outer.parentElement!.click());
    assert.equal(outerCloses, 1);
    assert.equal(document.activeElement, trigger);
  } finally {
    await act(async () => root.unmount());
    dom.window.close();
    for (const [key, descriptor] of previousGlobals) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
});
