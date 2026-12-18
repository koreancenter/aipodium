import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { detectSelectionContextType } from '../src/components/editor/TextFloatingBubbleMenu';

const readWorkspaceFile = (relPath: string): string =>
  fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf-8');

test('1. detectSelectionContextType accurately classifies non-Korean, tabular/metric, and Korean prose selections', () => {
  // Non-Korean prose (English, Japanese, Chinese)
  assert.equal(
    detectSelectionContextType('Please review the quarterly roadmap before Friday meeting.'),
    'non-korean'
  );
  assert.equal(
    detectSelectionContextType('今日の会議で新しい製品ロードマップを確認してください。'),
    'non-korean'
  );
  assert.equal(
    detectSelectionContextType('请在下周五之前完成季度总结报告。'),
    'non-korean'
  );

  // Tabular / list-like / metrics
  assert.equal(
    detectSelectionContextType('항목\t수량\t금액\n노트북\t2\t3,200,000원'),
    'tabular'
  );
  assert.equal(
    detectSelectionContextType('| 지표 | 1분기 | 2분기 |\n| 매출 | 120억 | 145억 |'),
    'tabular'
  );
  assert.equal(
    detectSelectionContextType('매출: 1,200만원, 비용: 850만원, 순이익: 350만원, 성장률: 24%'),
    'tabular'
  );
  assert.equal(
    detectSelectionContextType('- 1분기 매출: 120억원\n- 2분기 매출: 145억원\n- 전년 대비: 18%'),
    'tabular'
  );

  // Standard Korean prose
  assert.equal(
    detectSelectionContextType('이번 프로젝트에서는 사용자 경험을 가장 우선으로 고려하여 설계했습니다.'),
    'korean-prose'
  );

  // Regression: Multi-line prose with commas, dates, URLs, or plain bullets must NOT misclassify as tabular
  assert.equal(
    detectSelectionContextType(
      'AI Podium은 로컬 우선 환경에서, 외부 유출 걱정 없이 문서를 작성합니다.\n또한, 다양한 AI 모델을 자유롭게 전환할 수 있습니다.'
    ),
    'korean-prose'
  );
  assert.equal(
    detectSelectionContextType(
      'In 2026, we launched 3 new features, including offline support.\nHowever, users still asked for better performance, stability, and speed.'
    ),
    'non-korean'
  );
  assert.equal(
    detectSelectionContextType('2026년 12월 19일, 회의에서 1차 검토를 마쳤습니다.'),
    'korean-prose'
  );
  assert.equal(
    detectSelectionContextType(
      '- 첫 번째 문단에서는 배경을 설명합니다.\n- 두 번째 문단에서는 해결 방안을 제시합니다.'
    ),
    'korean-prose'
  );
  assert.equal(
    detectSelectionContextType('https://aipodium.net/guide에서 사용 방법을 확인하세요.'),
    'korean-prose'
  );
});

test('2. TextFloatingBubbleMenu removes redundant block buttons and keeps only 3 essential inline marks', () => {
  const bubbleContent = readWorkspaceFile('src/components/editor/TextFloatingBubbleMenu.tsx');

  // Removed redundant block controls & icons
  assert.doesNotMatch(bubbleContent, /\bHeading1\b|\bHeading2\b|\bHeading3\b/);
  assert.doesNotMatch(bubbleContent, /\bListOrdered\b|\bCheckSquare\b|\bQuote\b|\bStrikethrough\b|\bSquareCode\b/);
  assert.doesNotMatch(bubbleContent, /onApplyFormat\('h1'\)|onApplyFormat\('h2'\)|onApplyFormat\('h3'\)/);
  assert.doesNotMatch(bubbleContent, /onApplyFormat\('bullet'\)|onApplyFormat\('number'\)|onApplyFormat\('task'\)|onApplyFormat\('quote'\)/);

  // Kept only Bold, Italic, Code separated by hairline border-r border-white/[0.08]
  assert.match(bubbleContent, /onApplyFormat\('bold'\)/);
  assert.match(bubbleContent, /onApplyFormat\('italic'\)/);
  assert.match(bubbleContent, /onApplyFormat\('code'\)/);
  assert.match(bubbleContent, /border-r border-white\/\[0\.08\]/);
});

test('3. TextFloatingBubbleMenu implements slim borderless controls, 1-word verbs, Alt+V icon trigger, toast errors, and Review State bar', () => {
  const bubbleContent = readWorkspaceFile('src/components/editor/TextFloatingBubbleMenu.tsx');

  // Matte obsidian surface
  assert.ok(
    bubbleContent.includes('bg-[var(--bg-elevated)]/95 backdrop-blur-xl border border-white/[0.1] rounded-xl')
  );
  assert.ok(bubbleContent.includes('shadow-[0_16px_36px_-8px_rgba(0,0,0,0.85)]'));

  // Borderless buttons & crisp 1-word verbs with 13px muted icons
  assert.ok(bubbleContent.includes('border border-transparent hover:bg-white/[0.07] text-[var(--text-secondary)] hover:text-[var(--text-main)] rounded-lg h-7 px-2 text-xs font-medium transition-colors'));
  assert.ok(bubbleContent.includes('w-[13px] h-[13px]'));
  assert.ok(bubbleContent.includes('bt.quickRefine'));
  assert.ok(bubbleContent.includes('<span>축약</span>'));
  assert.ok(bubbleContent.includes('<span>확장</span>'));
  assert.ok(bubbleContent.includes('bt.quickTranslate'));
  assert.ok(bubbleContent.includes('<span>표 변환</span>'));

  // Inline Direct AI Instruction Input collapsed by default + compact icon toggle (Alt + V)
  assert.ok(bubbleContent.includes('MessageSquarePlus'));
  assert.ok(bubbleContent.includes('title="AI에게 직접 지시 (Alt+V)"'));
  assert.ok(bubbleContent.includes('id="text-bubble-direct-prompt-input"'));
  assert.ok(bubbleContent.includes('w-[min(260px,72vw)] min-w-0'));
  assert.match(bubbleContent, /e\.altKey\s*&&/);

  // Compact engine-missing notice uses onToast instead of inline red banner
  assert.match(bubbleContent, /onToast\?\.\(/);
  assert.doesNotMatch(bubbleContent, /setAiError|text-rose-400/);

  // Post-Rewrite Instant Action Bar (완료 / 다시 생성 / 원문 복구)
  assert.ok(bubbleContent.includes('id="text-bubble-review-bar"'));
  assert.ok(bubbleContent.includes('<span>완료</span>'));
  assert.ok(bubbleContent.includes('<span>다시 생성</span>'));
  assert.ok(bubbleContent.includes('<span>원문 복구</span>'));
});

test('4. TiptapWysiwygEditor wires activeMarks and post-rewrite reviewState (Accept / Regenerate / Revert)', () => {
  const tiptapContent = readWorkspaceFile('src/components/editor/TiptapWysiwygEditor.tsx');

  assert.match(tiptapContent, /const \[reviewState, setReviewState\] = useState/);
  assert.match(tiptapContent, /const handleAcceptReview = useCallback/);
  assert.match(tiptapContent, /const handleRegenerateReview = useCallback/);
  assert.match(tiptapContent, /const handleRevertReview = useCallback/);
  assert.match(tiptapContent, /activeMarks=\{\{/);
  assert.match(tiptapContent, /onAcceptReview=\{handleAcceptReview\}/);
  assert.match(tiptapContent, /onRegenerateReview=\{handleRegenerateReview\}/);
  assert.match(tiptapContent, /onRevertReview=\{handleRevertReview\}/);
  assert.match(tiptapContent, /replaceRange\(safeFrom, safeTo, current\.originalSlice\)/);
});
