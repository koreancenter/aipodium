import React, { useEffect, useState, useCallback } from 'react';
import {
  $getSelection,
  $isRangeSelection,
  $getNodeByKey,
  SELECTION_CHANGE_COMMAND,
  COMMAND_PRIORITY_LOW,
  type NodeKey,
} from 'lexical';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { $isCodeNode } from '@lexical/code';
import { $findMatchingParent } from '@lexical/utils';
import { Code2, Copy, Check } from 'lucide-react';

export const CODE_BLOCK_LANGUAGES = [
  { id: 'plain', label: '일반 텍스트' },
  { id: 'typescript', label: 'TypeScript' },
  { id: 'javascript', label: 'JavaScript' },
  { id: 'python', label: 'Python' },
  { id: 'html', label: 'HTML' },
  { id: 'css', label: 'CSS' },
  { id: 'json', label: 'JSON' },
  { id: 'bash', label: 'Shell' },
  { id: 'sql', label: 'SQL' },
  { id: 'markdown', label: 'Markdown' },
] as const;

export interface CodeBlockHeaderPluginProps {
  anchorElem: HTMLElement | null;
}

export const CodeBlockHeaderPlugin: React.FC<CodeBlockHeaderPluginProps> = ({ anchorElem }) => {
  const [editor] = useLexicalComposerContext();
  const [activeCodeBlock, setActiveCodeBlock] = useState<{
    key: NodeKey;
    language: string;
    top: number;
    right: number;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const syncActiveCodeBlock = useCallback(() => {
    if (!anchorElem) {
      setActiveCodeBlock(null);
      return;
    }

    editor.getEditorState().read(() => {
      const selection = $getSelection();
      if (!$isRangeSelection(selection)) {
        setActiveCodeBlock(null);
        return;
      }

      const anchorNode = selection.anchor.getNode();
      const codeNode = $isCodeNode(anchorNode)
        ? anchorNode
        : $findMatchingParent(anchorNode, $isCodeNode);

      if (!codeNode || !$isCodeNode(codeNode)) {
        setActiveCodeBlock(null);
        return;
      }

      const key = codeNode.getKey();
      const domEl = editor.getElementByKey(key);
      if (!domEl) {
        setActiveCodeBlock(null);
        return;
      }

      const anchorRect = anchorElem.getBoundingClientRect();
      const codeRect = domEl.getBoundingClientRect();
      const top = Math.max(4, codeRect.top - anchorRect.top + anchorElem.scrollTop + 6);
      const right = Math.max(12, anchorRect.right - codeRect.right + 8);

      setActiveCodeBlock({
        key,
        language: codeNode.getLanguage() || 'plain',
        top,
        right,
      });
    });
  }, [anchorElem, editor]);

  useEffect(() => {
    const unregisterSel = editor.registerCommand(
      SELECTION_CHANGE_COMMAND,
      () => {
        syncActiveCodeBlock();
        return false;
      },
      COMMAND_PRIORITY_LOW
    );
    const unregisterUpdate = editor.registerUpdateListener(() => {
      syncActiveCodeBlock();
    });
    return () => {
      unregisterSel();
      unregisterUpdate();
    };
  }, [editor, syncActiveCodeBlock]);

  const handleLanguageChange = useCallback(
    (nextLang: string) => {
      if (!activeCodeBlock) return;
      editor.update(() => {
        const node = $getNodeByKey(activeCodeBlock.key);
        if ($isCodeNode(node)) {
          node.setLanguage(nextLang);
        }
      });
      setActiveCodeBlock((prev) => (prev ? { ...prev, language: nextLang } : null));
    },
    [activeCodeBlock, editor]
  );

  const handleCopyCode = useCallback(() => {
    if (!activeCodeBlock) return;
    let text = '';
    editor.getEditorState().read(() => {
      const node = $getNodeByKey(activeCodeBlock.key);
      if (node) text = node.getTextContent();
    });
    if (!text) return;
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }).catch(() => {});
  }, [activeCodeBlock, editor]);

  if (!activeCodeBlock) return null;

  return (
    <div
      id="lexical-code-block-toolbar"
      style={{
        top: `${activeCodeBlock.top}px`,
        right: `${activeCodeBlock.right}px`,
      }}
      onMouseDown={(e) => e.stopPropagation()}
      className="absolute z-20 flex items-center gap-1 rounded-md bg-[var(--bg-elevated)]/95 border border-[var(--border-color)] px-1.5 py-0.5 text-[11px] select-none print:hidden"
    >
      <Code2 className="w-3 h-3 text-amber-400 shrink-0" />
      <select
        aria-label="코드 블록 언어 선택"
        value={activeCodeBlock.language}
        onChange={(e) => handleLanguageChange(e.target.value)}
        className="bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-main)] text-[11px] font-mono focus:outline-none cursor-pointer"
      >
        {CODE_BLOCK_LANGUAGES.map((lang) => (
          <option key={lang.id} value={lang.id} className="bg-[var(--bg-surface)] text-[var(--text-main)]">
            {lang.label}
          </option>
        ))}
      </select>
      <div className="w-px h-3 bg-white/[0.08] mx-0.5" />
      <button
        type="button"
        onClick={handleCopyCode}
        className="p-0.5 rounded text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.06] transition cursor-pointer"
        title="코드 복사"
        aria-label="코드 복사"
      >
        {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
      </button>
    </div>
  );
};
