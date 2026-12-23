import React, { useEffect } from 'react';
import {
  $getSelection,
  $isRangeSelection,
  INDENT_CONTENT_COMMAND,
  OUTDENT_CONTENT_COMMAND,
  KEY_TAB_COMMAND,
  KEY_BACKSPACE_COMMAND,
  COMMAND_PRIORITY_HIGH,
  COMMAND_PRIORITY_LOW,
} from 'lexical';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { $isListItemNode, $getListDepth, $isListNode } from '@lexical/list';
import { $findMatchingParent } from '@lexical/utils';

export const MAX_LIST_INDENT_LEVEL = 4;

export const ListIndentPlugin: React.FC = () => {
  const [editor] = useLexicalComposerContext();

  useEffect(() => {
    const unregisterTab = editor.registerCommand(
      KEY_TAB_COMMAND,
      (event: KeyboardEvent) => {
        const selection = $getSelection();
        if (!$isRangeSelection(selection)) return false;

        const anchorNode = selection.anchor.getNode();
        const listItem = $isListItemNode(anchorNode)
          ? anchorNode
          : $findMatchingParent(anchorNode, $isListItemNode);

        if (!listItem || !$isListItemNode(listItem)) {
          return false;
        }

        event.preventDefault();

        if (event.shiftKey) {
          editor.dispatchCommand(OUTDENT_CONTENT_COMMAND, undefined);
          return true;
        }

        const parentList = listItem.getParent();
        const depth = $isListNode(parentList) ? $getListDepth(parentList) : 1;
        if (depth >= MAX_LIST_INDENT_LEVEL) {
          return true;
        }

        editor.dispatchCommand(INDENT_CONTENT_COMMAND, undefined);
        return true;
      },
      COMMAND_PRIORITY_HIGH
    );

    const unregisterBackspace = editor.registerCommand(
      KEY_BACKSPACE_COMMAND,
      (event: KeyboardEvent) => {
        const selection = $getSelection();
        if (!$isRangeSelection(selection) || !selection.isCollapsed()) return false;
        if (selection.anchor.offset !== 0) return false;

        const anchorNode = selection.anchor.getNode();
        const listItem = $isListItemNode(anchorNode)
          ? anchorNode
          : $findMatchingParent(anchorNode, $isListItemNode);

        if (!listItem || !$isListItemNode(listItem)) return false;

        const parentList = listItem.getParent();
        const depth = $isListNode(parentList) ? $getListDepth(parentList) : 1;
        if (depth > 1 || listItem.getIndent() > 0) {
          event.preventDefault();
          editor.dispatchCommand(OUTDENT_CONTENT_COMMAND, undefined);
          return true;
        }

        return false;
      },
      COMMAND_PRIORITY_LOW
    );

    return () => {
      unregisterTab();
      unregisterBackspace();
    };
  }, [editor]);

  return null;
};
