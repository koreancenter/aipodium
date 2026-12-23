export type ToolbarGroupId = 'typography' | 'history' | 'formatting' | 'paragraph' | 'insert';

export interface FloatingToolbarPosition {
  x: number;
  y: number;
  collapsed?: boolean;
}

export interface ToolbarLayoutState {
  order: ToolbarGroupId[];
  floating: Partial<Record<ToolbarGroupId, FloatingToolbarPosition>>;
}

export const TOOLBAR_LAYOUT_STORAGE_KEY = 'aipodium_toolbar_layout_v1';

export const DEFAULT_TOOLBAR_ORDER: readonly ToolbarGroupId[] = [
  'typography',
  'history',
  'formatting',
  'paragraph',
  'insert',
] as const;

export const TOOLBAR_GROUP_LABELS: Record<ToolbarGroupId, string> = {
  typography: '서체',
  history: '실행',
  formatting: '서식',
  paragraph: '문단',
  insert: '삽입',
};

export function createDefaultToolbarLayout(): ToolbarLayoutState {
  return {
    order: [...DEFAULT_TOOLBAR_ORDER],
    floating: {},
  };
}

export function normalizeToolbarLayout(raw: unknown): ToolbarLayoutState {
  if (!raw || typeof raw !== 'object') {
    return createDefaultToolbarLayout();
  }
  const obj = raw as Record<string, any>;
  const validSet = new Set<ToolbarGroupId>(DEFAULT_TOOLBAR_ORDER);

  const rawOrder: ToolbarGroupId[] = Array.isArray(obj.order)
    ? obj.order.filter((id: any): id is ToolbarGroupId => validSet.has(id))
    : [];
  const dedupedOrder: ToolbarGroupId[] = [];
  for (const id of rawOrder) {
    if (!dedupedOrder.includes(id)) dedupedOrder.push(id);
  }
  for (const id of DEFAULT_TOOLBAR_ORDER) {
    if (!dedupedOrder.includes(id)) dedupedOrder.push(id);
  }

  const floating: Partial<Record<ToolbarGroupId, FloatingToolbarPosition>> = {};
  if (obj.floating && typeof obj.floating === 'object') {
    for (const id of DEFAULT_TOOLBAR_ORDER) {
      const pos = obj.floating[id];
      if (pos && typeof pos === 'object' && Number.isFinite(Number(pos.x)) && Number.isFinite(Number(pos.y))) {
        floating[id] = {
          x: Math.max(8, Math.round(Number(pos.x))),
          y: Math.max(48, Math.round(Number(pos.y))),
          collapsed: Boolean(pos.collapsed),
        };
      }
    }
  }

  return { order: dedupedOrder, floating };
}

export function reorderToolbarGroups(
  order: ToolbarGroupId[],
  sourceId: ToolbarGroupId,
  targetId: ToolbarGroupId
): ToolbarGroupId[] {
  if (sourceId === targetId) return order;
  const next = order.filter((id) => id !== sourceId);
  const targetIdx = next.indexOf(targetId);
  if (targetIdx === -1) {
    next.push(sourceId);
    return next;
  }
  next.splice(targetIdx, 0, sourceId);
  return next;
}

export function loadToolbarLayout(): ToolbarLayoutState {
  try {
    if (typeof localStorage === 'undefined') return createDefaultToolbarLayout();
    const raw = localStorage.getItem(TOOLBAR_LAYOUT_STORAGE_KEY);
    if (!raw) return createDefaultToolbarLayout();
    return normalizeToolbarLayout(JSON.parse(raw));
  } catch {
    return createDefaultToolbarLayout();
  }
}

export function saveToolbarLayout(state: ToolbarLayoutState): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(TOOLBAR_LAYOUT_STORAGE_KEY, JSON.stringify(state));
  } catch {}
}
