import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { AIThinkingIndicator } from '../src/components/chat/AIThinkingIndicator';
import { AIThinkingExample } from '../src/components/chat/AIThinkingExample';
import { getCoreTranslations } from '../src/locales/coreLocale';

test('1. AIThinkingIndicator and AIThinkingExample are exported properly from chat module', () => {
  assert.equal(typeof AIThinkingIndicator, 'function', 'AIThinkingIndicator must be a React functional component');
  assert.equal(typeof AIThinkingExample, 'function', 'AIThinkingExample must be a React functional component');
});

test('2. Anti-Slop / Icon Restraint: No robot, star, sparkle, dummy placeholder, or blinking cursor bars', () => {
  const componentSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/chat/AIThinkingIndicator.tsx'),
    'utf-8'
  );
  const bubbleSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/AiMessageBubble.tsx'),
    'utf-8'
  );

  // Assert NO decorative icons are imported or rendered as elements in AIThinkingIndicator
  assert.equal(
    /import\s*\{[^}]*\b(Bot|Sparkle|Sparkles|Star|Stars|Wand|Cpu|Terminal|RotateCw)\b[^}]*\}\s*from\s*['"]lucide-react['"]/.test(componentSource),
    false,
    'Must not import decorative bot, sparkle, or star icons from lucide-react'
  );
  assert.equal(
    /<(Bot|Sparkle|Sparkles|Star|Stars|Wand|Cpu|Terminal|RotateCw)\b/.test(componentSource),
    false,
    'Must not render decorative bot, sparkle, or star elements'
  );
  assert.equal(/blinking-cursor|cursor-bar|animate-blink|stream-caret-pulse/.test(componentSource), false, 'Must not use blinking cursor bar');
  assert.equal(/Analyzing query context/.test(componentSource), false, 'Must not render fake placeholder reasoning text');

  // Assert only ChevronRight is imported from lucide-react and constrained to 12px
  assert.match(componentSource, /import\s*\{\s*ChevronRight\s*\}\s*from\s*['"]lucide-react['"]/);
  assert.match(componentSource, /size=\{12\}/, 'Chevron icon must be subtle 12px');

  // Assert AiMessageBubble removed redundant animations, robot avatar pulse, and stream caret
  assert.equal(/stream-caret-pulse/.test(bubbleSource), false, 'AiMessageBubble must not inject stream-caret-pulse');
  assert.equal(/답변 작성 중/.test(bubbleSource), false, 'AiMessageBubble must not render duplicate streaming badge');
  assert.equal(/animate-ping/.test(bubbleSource), false, 'AiMessageBubble must not render animate-ping dot');
  assert.equal(/Bot[^>]*animate-pulse/.test(bubbleSource), false, 'AiMessageBubble must not render pulsing Bot avatar');
});

test('3. Visual states, live timer, two-mode rendering, and localization match design guidelines', () => {
  const componentSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/chat/AIThinkingIndicator.tsx'),
    'utf-8'
  );

  // Active state shimmer, tabular-nums timer, and localized keys
  assert.match(componentSource, /thinking-shimmer-text/, 'Must apply thinking-shimmer-text class for active shimmer');
  assert.match(componentSource, /tabular-nums/, 'Must use tabular-nums for live elapsed timer');
  assert.match(componentSource, /chatLabels\.thinkingInProgress/, 'Must use localized thinkingInProgress label');
  assert.match(componentSource, /chatLabels\.thoughtForSeconds/, 'Must use localized thoughtForSeconds formatter');
  assert.match(componentSource, /chatLabels\.reasoningComplete/, 'Must use localized reasoningComplete fallback');
  assert.match(componentSource, /chatLabels\.preparingResponse/, 'Must use localized preparingResponse for non-reasoning wait');

  // Reasoning mode disclosure and expanded container specs
  assert.match(componentSource, /text-\[13px\]/, 'Must use compact 13px disclosure row typography');
  assert.match(componentSource, /max-h-48 overflow-y-auto/, 'Must constrain expanded reasoning container with max-h-48 overflow-y-auto');
  assert.match(componentSource, /border-l border-white\/\[0\.1\]/, 'Must use subtle left hairline border-l border-white/[0.1]');
  assert.match(componentSource, /text-\[12px\]/, 'Must use 12px typography for expanded reasoning content');
  assert.match(componentSource, /leading-relaxed/, 'Must use leading-relaxed line height');
  assert.match(componentSource, /text-\[var\(--text-tertiary\)\]/, 'Must use var(--text-tertiary) for reasoning content');
  assert.match(componentSource, /thinking-reasoning-scroll/, 'Must apply scroll fade mask class');

  // Verify Korean & English locale entries
  const koChat = getCoreTranslations('ko').chat;
  const enChat = getCoreTranslations('en').chat;
  assert.equal(koChat.thinkingInProgress, '생각 중');
  assert.equal(koChat.thoughtForSeconds('4.2'), '4.2초 동안 생각함');
  assert.equal(koChat.preparingResponse, '응답 준비 중');
  assert.ok(koChat.reasoningComplete.length > 0);
  assert.equal(enChat.thinkingInProgress, 'Thinking');
  assert.equal(enChat.thoughtForSeconds('4.2'), 'Thought for 4.2s');
  assert.equal(enChat.preparingResponse, 'Generating response');
  assert.equal(enChat.reasoningComplete, 'Reasoning complete');
});

test('4. CSS Keyframes, smooth shimmer, scroll mask fade, and caret removal in index.css', () => {
  const cssSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/index.css'),
    'utf-8'
  );

  // Verify @keyframes thinkingShimmer
  assert.match(cssSource, /@keyframes\s+thinkingShimmer/, 'Must define @keyframes thinkingShimmer in CSS');

  // Verify .thinking-shimmer-text
  assert.match(cssSource, /\.thinking-shimmer-text\s*\{/, 'Must define .thinking-shimmer-text class');
  assert.match(cssSource, /-webkit-background-clip:\s*text;/, 'Must clip background to text');
  assert.match(cssSource, /color:\s*transparent;/, 'Must make text fill transparent for gradient reveal');

  // Verify scroll fade mask utility
  assert.match(cssSource, /\.thinking-reasoning-scroll\s*\{/, 'Must define .thinking-reasoning-scroll mask fade class');

  // Verify stream-caret-pulse was removed
  assert.equal(/\.stream-caret-pulse/.test(cssSource), false, 'Must remove .stream-caret-pulse from index.css');

  // Verify prefers-reduced-motion compliance
  assert.match(cssSource, /@media\s*\(\s*prefers-reduced-motion:\s*reduce\s*\)/, 'Must provide prefers-reduced-motion fallback');
});

test('5. AIThinkingExample demonstrates chat message integration', () => {
  const exampleSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/chat/AIThinkingExample.tsx'),
    'utf-8'
  );

  assert.match(exampleSource, /<AIThinkingIndicator/, 'Example must render AIThinkingIndicator');
  assert.match(exampleSource, /isThinking=\{!!msg\.isThinking\}/, 'Example must bind isThinking');
  assert.match(exampleSource, /thinkingContent=\{msg\.thinkingContent\}/, 'Example must bind thinkingContent');
  assert.match(exampleSource, /durationSeconds=\{msg\.durationSeconds\}/, 'Example must bind durationSeconds');
});
