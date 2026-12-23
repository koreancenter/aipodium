import {
  TRANSFORMERS,
  CHECK_LIST,
  type ElementTransformer,
  type MultilineElementTransformer,
  type Transformer,
} from '@lexical/markdown';
import {
  CalloutNode,
  CALLOUT_VARIANTS,
  $createCalloutNode,
  $isCalloutNode,
  type CalloutVariant,
} from './nodes/CalloutNode';
import {
  CollapsibleNode,
  $createCollapsibleNode,
  $isCollapsibleNode,
} from './nodes/CollapsibleNode';
import {
  EquationNode,
  $createEquationNode,
  $isEquationNode,
} from './nodes/EquationNode';
import {
  PageBreakNode,
  $createPageBreakNode,
  $isPageBreakNode,
} from './nodes/PageBreakNode';
import {
  ImageNode,
  $createImageNode,
  $isImageNode,
  normalizeWordImageAlign,
  normalizeWordImageWrap,
} from './nodes/ImageNode';
import {
  DiagramNode,
  $createDiagramNode,
  $isDiagramNode,
} from './nodes/DiagramNode';
import {
  ChartNode,
  $createChartNode,
  $isChartNode,
} from './nodes/ChartNode';

export const PAGE_BREAK_TRANSFORMER: ElementTransformer = {
  dependencies: [PageBreakNode],
  export: (node) => {
    if (!$isPageBreakNode(node)) return null;
    return '<div class="vibe-page-break"></div>';
  },
  regExp: /^<div\s+class=["']vibe-page-break["']\s*>\s*<\/div>$/i,
  replace: (parentNode) => {
    const node = $createPageBreakNode();
    parentNode.replace(node);
  },
  type: 'element',
};

export const EQUATION_BLOCK_TRANSFORMER: MultilineElementTransformer = {
  dependencies: [EquationNode],
  export: (node) => {
    if (!$isEquationNode(node)) return null;
    return `$$\n${node.getEquation()}\n$$`;
  },
  regExpStart: /^\$\$$/,
  regExpEnd: { optional: true, regExp: /^\$\$$/ },
  replace: (rootNode, _children, _startMatch, _endMatch, linesInBetween) => {
    const equation = (linesInBetween || []).join('\n').trim();
    const node = $createEquationNode(equation || 'E = mc^2', false);
    rootNode.append(node);
  },
  type: 'multiline-element',
};

export const CALLOUT_TRANSFORMER: ElementTransformer = {
  dependencies: [CalloutNode],
  export: (node) => {
    if (!$isCalloutNode(node)) return null;
    const meta = CALLOUT_VARIANTS.find((v) => v.id === node.getVariant()) || CALLOUT_VARIANTS[0];
    const body = node
      .getText()
      .split('\n')
      .map((line) => `> ${line}`)
      .join('\n');
    return `> [!${meta.marker}]\n${body}`;
  },
  regExp: /^>\s*\[!(NOTE|TIP|WARNING|IMPORTANT)\]\s*(.*)$/i,
  replace: (parentNode, _children, match) => {
    const rawMarker = (match[1] || 'NOTE').toUpperCase();
    const variantMap: Record<string, CalloutVariant> = {
      NOTE: 'info',
      TIP: 'tip',
      WARNING: 'warning',
      IMPORTANT: 'important',
    };
    const variant = variantMap[rawMarker] || 'info';
    const text = (match[2] || '').trim();
    parentNode.replace($createCalloutNode(variant, text));
  },
  type: 'element',
};

export const COLLAPSIBLE_TRANSFORMER: ElementTransformer = {
  dependencies: [CollapsibleNode],
  export: (node) => {
    if (!$isCollapsibleNode(node)) return null;
    return `<details${node.getOpen() ? ' open' : ''}><summary>${node.getTitle()}</summary>\n\n${node.getBody()}\n</details>`;
  },
  regExp: /^<details(?:\s+open)?><summary>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>$/i,
  replace: (parentNode, _children, match) => {
    const title = (match[1] || '상세 내용').trim();
    const body = (match[2] || '').trim();
    parentNode.replace($createCollapsibleNode(title, body, false));
  },
  type: 'element',
};

export const IMAGE_MARKDOWN_TRANSFORMER: ElementTransformer = {
  dependencies: [ImageNode],
  export: (node) => {
    if (!$isImageNode(node)) return null;
    const src = node.getSrc();
    const alt = node.getAlt().replace(/"/g, '&quot;');
    const width = node.getWidth();
    const align = node.getAlign();
    const wrap = node.getWrap();
    const caption = node.getCaption().replace(/"/g, '&quot;');
    if (width || align !== 'center' || wrap !== 'block' || caption) {
      const attrs = [
        `src="${src}"`,
        `alt="${alt}"`,
        width ? `width="${width}"` : '',
        `align="${align}"`,
        wrap !== 'block' ? `data-wrap="${wrap}"` : '',
        caption ? `data-caption="${caption}"` : '',
      ]
        .filter(Boolean)
        .join(' ');
      return `<img ${attrs} />`;
    }
    return `![${node.getAlt()}](${src})`;
  },
  regExp: /^(?:!\[([^\]]*)\]\(([^)]+)\)|<img\s+([^>]+?)\s*\/?>)$/i,
  replace: (parentNode, _children, match) => {
    if (match[2]) {
      parentNode.replace($createImageNode({ src: match[2].trim(), alt: match[1] || '' }));
      return;
    }
    const rawAttrs = match[3] || '';
    const getAttr = (name: string) => {
      const m = rawAttrs.match(new RegExp(`${name}=["']([^"']*)["']`, 'i'));
      return m ? m[1] : '';
    };
    const src = getAttr('src');
    if (!src) return;
    parentNode.replace(
      $createImageNode({
        src,
        alt: getAttr('alt'),
        width: getAttr('width') || null,
        align: normalizeWordImageAlign(getAttr('align') || getAttr('data-align')),
        wrap: normalizeWordImageWrap(getAttr('data-wrap')),
        caption: getAttr('data-caption'),
      })
    );
  },
  type: 'element',
};

export const DIAGRAM_BLOCK_TRANSFORMER: MultilineElementTransformer = {
  dependencies: [DiagramNode],
  export: (node) => {
    if (!$isDiagramNode(node)) return null;
    return `\`\`\`diagram\n${node.getPayload()}\n\`\`\``;
  },
  regExpStart: /^```(?:vibe-)?diagram\s*$/i,
  regExpEnd: { optional: true, regExp: /^```\s*$/ },
  replace: (rootNode, _children, _startMatch, _endMatch, linesInBetween) => {
    const rawPayload = (linesInBetween || []).join('\n').trim();
    rootNode.append($createDiagramNode(rawPayload || undefined));
  },
  type: 'multiline-element',
};

export const CHART_BLOCK_TRANSFORMER: MultilineElementTransformer = {
  dependencies: [ChartNode],
  export: (node) => {
    if (!$isChartNode(node)) return null;
    return `\`\`\`chart\n${node.getPayload()}\n\`\`\``;
  },
  regExpStart: /^```(?:vibe-)?chart\s*$/i,
  regExpEnd: { optional: true, regExp: /^```\s*$/ },
  replace: (rootNode, _children, _startMatch, _endMatch, linesInBetween) => {
    const rawPayload = (linesInBetween || []).join('\n').trim();
    rootNode.append($createChartNode(rawPayload || undefined));
  },
  type: 'multiline-element',
};

export const VIBE_MARKDOWN_TRANSFORMERS: Transformer[] = [
  CHART_BLOCK_TRANSFORMER,
  DIAGRAM_BLOCK_TRANSFORMER,
  IMAGE_MARKDOWN_TRANSFORMER,
  PAGE_BREAK_TRANSFORMER,
  EQUATION_BLOCK_TRANSFORMER,
  CALLOUT_TRANSFORMER,
  COLLAPSIBLE_TRANSFORMER,
  CHECK_LIST,
  ...TRANSFORMERS,
];
