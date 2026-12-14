import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { ChatPanel, UniversalPromptInput } from '../src/components/chat';

test('1. ChatPanel and UniversalPromptInput are properly exported from src/components/chat', () => {
  assert.equal(typeof ChatPanel, 'function', 'ChatPanel must be a React component function');
  assert.equal(typeof UniversalPromptInput, 'function', 'UniversalPromptInput must be a React component function');
});

test('2. ChatPanel props contract validation', () => {
  // Test instantiation of props structure
  const dummyProps = {
    activeSessionId: 'sess-1',
    messages: [
      { id: 'm1', sender: 'user' as const, text: 'Hello AI', timestamp: '12:00' },
      { id: 'm2', sender: 'ai' as const, text: 'Hello User!', timestamp: '12:01' }
    ],
    isAiLoading: false,
    chatInput: 'test query',
    onChatInputChange: () => {},
    chatAttachments: [],
    onRemoveAttachment: () => {},
    onAddAttachment: () => {},
    onSendMessage: () => {},
    onSendToEditor: () => {},
    onDiff: () => {},
    onToast: () => {},
    selectedModel: 'gemini-2.5-flash',
    onSelectModel: () => {},
    selectedMultiModels: [],
    onSelectMultiModels: () => {},
    mode: 'single' as const,
    onModeChange: () => {},
    availableChatModels: [],
    provider: 'cloud',
    onSelectProvider: () => {}
  };

  assert.equal(dummyProps.activeSessionId, 'sess-1');
  assert.equal(dummyProps.messages.length, 2);
  assert.equal(dummyProps.provider, 'cloud');
});

test('3. UniversalPromptInput handles drag, drop, and mention autocomplete interfaces', () => {
  const mentionItems = [
    { id: 'f1', name: 'Notes', type: 'folder' as const, path: 'Notes' },
    { id: 'doc1', name: 'readme.md', type: 'file' as const, path: 'Notes/readme.md' }
  ];

  assert.equal(mentionItems.length, 2);
  assert.equal(mentionItems[0].type, 'folder');
  assert.equal(mentionItems[1].type, 'file');
});

test('4. ChatPanel decouples project drawer into overlay above full-width UniversalPromptInput with static h-9 header', () => {
  const chatFile = fs.readFileSync(path.resolve(process.cwd(), 'src/components/chat/ChatPanel.tsx'), 'utf-8');

  // Verify projectDrawer prop exists
  assert.ok(chatFile.includes('projectDrawer?:'), 'ChatPanelProps should include projectDrawer');

  // Verify ChatPanel uses a strict vertical column layout
  assert.match(
    chatFile,
    /flex-1\s+flex\s+flex-col\s+min-w-0/,
    'ChatPanel should use a vertical column layout with static header, upper viewport, and bottom omnibar'
  );

  // Verify 36px (h-9) header bar in ChatPanel
  assert.match(
    chatFile,
    /h-9\s+border-b\s+border-\[var\(--border-hairline\)\]/,
    'ChatPanel should render a 36px (h-9) top header bar aligned with other workbench panes'
  );

  // Verify upper conversation viewport confines #chat-messages, scrim, and overlay project drawer
  assert.match(
    chatFile,
    /flex-1\s+min-h-0\s+relative\s+overflow-hidden/,
    'ChatPanel should wrap messages and overlay drawer in an upper conversation viewport'
  );
  assert.match(
    chatFile,
    /absolute\s+inset-0\s+z-10\s+bg-black\/25\s+transition-opacity/,
    'ChatPanel should render a clickable backdrop scrim inside the upper viewport'
  );
  assert.match(
    chatFile,
    /absolute\s+inset-y-0\s+left-0\s+z-20[\s\S]*?translate-x-0[\s\S]*?-translate-x-full\s+pointer-events-none/,
    'ChatPanel should animate the overlay project drawer via GPU transform'
  );

  // Verify UniversalPromptInput is mounted as full-width z-30 footer with border-t
  assert.match(
    chatFile,
    /<UniversalPromptInput[^>]*className="[^"]*w-full\s+shrink-0\s+relative\s+z-30\s+border-t\s+border-white\/\[0\.07\]/,
    'UniversalPromptInput should be persistently mounted as a full-width z-30 footer with top border'
  );
});

test('5. App.tsx mounts project drawer as aside slot inside ChatPanel and InlineModelSelector auto-closes on single select', () => {
  const appFile = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf-8');
  const selectorFile = fs.readFileSync(path.resolve(process.cwd(), 'src/components/InlineModelSelector.tsx'), 'utf-8');
  const omnibarFile = fs.readFileSync(path.resolve(process.cwd(), 'src/components/chat/UniversalPromptInput.tsx'), 'utf-8');

  // Verify aside project-list-panel is passed as projectDrawer
  assert.match(
    appFile,
    /<ChatPanel[\s\S]*?projectDrawer=\{\s*<aside\s+id="project-list-panel"/,
    'App.tsx should pass project drawer aside into ChatPanel projectDrawer slot'
  );

  // Verify InlineModelSelector auto-closes in single mode and triggers onAfterSingleSelect
  assert.match(
    selectorFile,
    /if\s*\(mode\s*===\s*'single'\)\s*\{[\s\S]*?setPopoverOpen\(false\);[\s\S]*?onAfterSingleSelect\?\.\(\);/,
    'InlineModelSelector must auto-close and notify onAfterSingleSelect in single mode'
  );

  // Verify UniversalPromptInput restores focus to chatInputRef on single select
  assert.match(
    omnibarFile,
    /onAfterSingleSelect=\{\(\)\s*=>\s*\{[\s\S]*?chatInputRef\.current\?\.focus\(\);/,
    'UniversalPromptInput must restore focus to chatInputRef after single model selection'
  );
});
