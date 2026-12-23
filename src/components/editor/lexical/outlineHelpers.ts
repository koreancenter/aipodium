export type HeadingTagName = 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';

export interface HeadingOutlineItem {
  key: string;
  tag: HeadingTagName;
  level: number;
  text: string;
  blockIndex: number;
}

export interface OutlineBlockDescriptor {
  key: string;
  headingLevel: number | null;
}

export function headingTagToLevel(tag: string): number {
  const match = tag.match(/^h([1-6])$/i);
  return match ? Number(match[1]) : 1;
}

export function levelToHeadingTag(level: number): HeadingTagName {
  const clamped = Math.max(1, Math.min(6, Math.round(level)));
  return `h${clamped}` as HeadingTagName;
}

export function computeHeadingLevelChange(currentLevel: number, delta: -1 | 1): HeadingTagName {
  return levelToHeadingTag(currentLevel + delta);
}

/**
 * Returns the inclusive [startIndex, endIndex] slice of top-level blocks
 * belonging to the heading at `headingBlockIndex` (the heading itself plus all
 * following body blocks until the next heading with level <= sourceLevel).
 */
export function computeSectionSliceRange(
  blocks: OutlineBlockDescriptor[],
  headingBlockIndex: number
): [number, number] | null {
  if (headingBlockIndex < 0 || headingBlockIndex >= blocks.length) return null;
  const sourceLevel = blocks[headingBlockIndex].headingLevel;
  if (sourceLevel === null) return null;

  let endIndex = headingBlockIndex;
  for (let i = headingBlockIndex + 1; i < blocks.length; i++) {
    const nextLevel = blocks[i].headingLevel;
    if (nextLevel !== null && nextLevel <= sourceLevel) {
      break;
    }
    endIndex = i;
  }
  return [headingBlockIndex, endIndex];
}

export interface SectionReorderPlan {
  sliceKeys: string[];
  anchorKey: string;
  insertPosition: 'before' | 'after';
}

/**
 * Computes an atomic section-move plan so dragging a heading moves its entire
 * section (heading + child paragraphs/tables/images/subheadings) before or after
 * the target heading's section. Returns null if the drop is a no-op or inside itself.
 */
export function computeReorderedSectionPlan(
  blocks: OutlineBlockDescriptor[],
  sourceHeadingKey: string,
  targetHeadingKey: string,
  position: 'before' | 'after'
): SectionReorderPlan | null {
  if (sourceHeadingKey === targetHeadingKey) return null;

  const sourceIdx = blocks.findIndex((b) => b.key === sourceHeadingKey);
  const targetIdx = blocks.findIndex((b) => b.key === targetHeadingKey);
  if (sourceIdx === -1 || targetIdx === -1) return null;

  const sourceRange = computeSectionSliceRange(blocks, sourceIdx);
  const targetRange = computeSectionSliceRange(blocks, targetIdx);
  if (!sourceRange || !targetRange) return null;

  const [srcStart, srcEnd] = sourceRange;
  const [tgtStart, tgtEnd] = targetRange;

  // Prevent dropping a section inside itself
  if (targetIdx >= srcStart && targetIdx <= srcEnd) {
    return null;
  }

  const sliceKeys = blocks.slice(srcStart, srcEnd + 1).map((b) => b.key);
  if (position === 'before') {
    return {
      sliceKeys,
      anchorKey: blocks[tgtStart].key,
      insertPosition: 'before',
    };
  }
  return {
    sliceKeys,
    anchorKey: blocks[tgtEnd].key,
    insertPosition: 'after',
  };
}
