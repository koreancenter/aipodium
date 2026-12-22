import React, { useEffect, useRef } from 'react';
import {
  $getSelection,
  $isRangeSelection,
  $getRoot,
  $getNodeByKey,
  $createParagraphNode,
  PASTE_COMMAND,
  DROP_COMMAND,
  COMMAND_PRIORITY_HIGH,
  type LexicalNode,
} from 'lexical';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { isSupportedImageFile, processImageOrSvgFile } from '../../../utils/imageUploadHelper';
import { ImageNode, $createImageNode } from './nodes/ImageNode';
import { DiagramNode } from './nodes/DiagramNode';
import { ChartNode } from './nodes/ChartNode';
import { CalloutNode } from './nodes/CalloutNode';
import { CollapsibleNode } from './nodes/CollapsibleNode';
import { EquationNode } from './nodes/EquationNode';
import { PageBreakNode } from './nodes/PageBreakNode';

export const OBJECT_CLIPBOARD_MIME = 'application/x-aipodium-lexical-node';

export function deserializeCustomLexicalObject(raw: any): LexicalNode | null {
  if (!raw || typeof raw !== 'object' || typeof raw.type !== 'string') return null;
  switch (raw.type) {
    case 'word-image':
      return ImageNode.importJSON(raw);
    case 'diagram-block':
      return DiagramNode.importJSON(raw);
    case 'chart-block':
      return ChartNode.importJSON(raw);
    case 'callout':
      return CalloutNode.importJSON(raw);
    case 'collapsible':
      return CollapsibleNode.importJSON(raw);
    case 'equation':
      return EquationNode.importJSON(raw);
    case 'page-break':
      return PageBreakNode.importJSON(raw);
    default:
      return null;
  }
}

export interface ObjectClipboardPluginProps {
  onToast?: (message: string, type?: 'info' | 'warn' | 'error' | 'success') => void;
}

export const ObjectClipboardPlugin: React.FC<ObjectClipboardPluginProps> = ({ onToast }) => {
  const [editor] = useLexicalComposerContext();
  const internalClipboardRef = useRef<any | null>(null);

  useEffect(() => {
    const handleCustomClipboardWrite = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (!detail?.node) return;
      internalClipboardRef.current = detail.node;
      try {
        const payload = JSON.stringify({ __aipodiumObject: true, node: detail.node });
        navigator.clipboard?.writeText(payload).catch(() => {});
      } catch {}
      onToast?.(detail.cut ? '객체를 잘라냈습니다.' : '객체를 복사했습니다.', 'info');
    };

    window.addEventListener('lexical:object-clipboard-write', handleCustomClipboardWrite);
    return () => {
      window.removeEventListener('lexical:object-clipboard-write', handleCustomClipboardWrite);
    };
  }, [onToast]);

  useEffect(() => {
    const insertNodeAtSelection = (newNode: LexicalNode) => {
      editor.update(() => {
        const selection = $getSelection();
        const trailing = $createParagraphNode();
        if ($isRangeSelection(selection)) {
          const top = selection.anchor.getNode().getTopLevelElement();
          if (top) {
            top.insertAfter(newNode);
            newNode.insertAfter(trailing);
          } else {
            selection.insertNodes([newNode, trailing]);
          }
        } else {
          $getRoot().append(newNode, trailing);
        }
        trailing.selectStart();
      });
    };

    const handlePaste = editor.registerCommand(
      PASTE_COMMAND,
      (event: ClipboardEvent) => {
        const clipboardData = event.clipboardData;

        // 1. Check for pasted image files from OS clipboard
        if (clipboardData?.files && clipboardData.files.length > 0) {
          const imageFile = Array.from(clipboardData.files).find((f) => isSupportedImageFile(f));
          if (imageFile) {
            event.preventDefault();
            processImageOrSvgFile(imageFile)
              .then((processed) => {
                insertNodeAtSelection(
                  $createImageNode({
                    src: processed.src,
                    alt: processed.alt || imageFile.name,
                    width: processed.defaultWidth || '75%',
                    align: 'center',
                    wrap: 'block',
                  })
                );
                onToast?.('클립보드 이미지를 붙여넣었습니다.', 'success');
              })
              .catch(() => {});
            return true;
          }
        }

        // 2. Check for serialized AI Podium Lexical object JSON in clipboard text or internal buffer
        const textData = clipboardData?.getData('text/plain') || '';
        if (textData.includes('"__aipodiumObject":true')) {
          try {
            const parsed = JSON.parse(textData);
            if (parsed?.__aipodiumObject && parsed?.node) {
              event.preventDefault();
              editor.update(() => {
                const node = deserializeCustomLexicalObject(parsed.node);
                if (node) {
                  const selection = $getSelection();
                  const trailing = $createParagraphNode();
                  if ($isRangeSelection(selection)) {
                    const top = selection.anchor.getNode().getTopLevelElement();
                    if (top) {
                      top.insertAfter(node);
                      node.insertAfter(trailing);
                    } else {
                      selection.insertNodes([node, trailing]);
                    }
                  } else {
                    $getRoot().append(node, trailing);
                  }
                  trailing.selectStart();
                }
              });
              return true;
            }
          } catch {}
        }

        if (!textData && internalClipboardRef.current) {
          event.preventDefault();
          const buffered = internalClipboardRef.current;
          editor.update(() => {
            const node = deserializeCustomLexicalObject(buffered);
            if (node) {
              const selection = $getSelection();
              const trailing = $createParagraphNode();
              if ($isRangeSelection(selection)) {
                const top = selection.anchor.getNode().getTopLevelElement();
                if (top) {
                  top.insertAfter(node);
                  node.insertAfter(trailing);
                } else {
                  selection.insertNodes([node, trailing]);
                }
              } else {
                $getRoot().append(node, trailing);
              }
              trailing.selectStart();
            }
          });
          return true;
        }

        return false;
      },
      COMMAND_PRIORITY_HIGH
    );

    const handleDrop = editor.registerCommand(
      DROP_COMMAND,
      (event: DragEvent) => {
        const dt = event.dataTransfer;
        if (!dt) return false;

        // 1. OS image file drop onto canvas
        if (dt.files && dt.files.length > 0) {
          const imageFile = Array.from(dt.files).find((f) => isSupportedImageFile(f));
          if (imageFile) {
            event.preventDefault();
            processImageOrSvgFile(imageFile)
              .then((processed) => {
                insertNodeAtSelection(
                  $createImageNode({
                    src: processed.src,
                    alt: processed.alt || imageFile.name,
                    width: processed.defaultWidth || '75%',
                    align: 'center',
                    wrap: 'block',
                  })
                );
                onToast?.('드롭한 이미지를 삽입했습니다.', 'success');
              })
              .catch(() => {});
            return true;
          }
        }

        // 2. Internal Lexical object drag-and-drop reordering
        const draggedKey = dt.getData('application/x-aipodium-node-key');
        if (draggedKey) {
          event.preventDefault();
          editor.update(() => {
            const sourceNode = $getNodeByKey(draggedKey);
            if (!sourceNode) return;
            const selection = $getSelection();
            if ($isRangeSelection(selection)) {
              const targetTop = selection.anchor.getNode().getTopLevelElement();
              if (targetTop && targetTop.getKey() !== sourceNode.getKey()) {
                targetTop.insertAfter(sourceNode);
                return;
              }
            }
            $getRoot().append(sourceNode);
          });
          return true;
        }

        return false;
      },
      COMMAND_PRIORITY_HIGH
    );

    return () => {
      handlePaste();
      handleDrop();
    };
  }, [editor, onToast]);

  return null;
};
