import React, { useState, useCallback, useRef } from 'react';
import {
  DecoratorNode,
  type DOMConversionMap,
  type DOMExportOutput,
  type EditorConfig,
  type LexicalEditor,
  type LexicalNode,
  type NodeKey,
  type SerializedLexicalNode,
  type Spread,
  $getNodeByKey,
} from 'lexical';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  BarChart3,
  LineChart as LineChartIcon,
  AreaChart as AreaChartIcon,
  PieChart as PieChartIcon,
  Table2,
  Plus,
  Trash2,
  Copy,
  Scissors,
  Download,
} from 'lucide-react';

export type ChartKind = 'bar' | 'line' | 'area' | 'pie';

export interface ChartDatum {
  label: string;
  value: number;
}

export interface ChartPayload {
  title: string;
  kind: ChartKind;
  data: ChartDatum[];
}

export const CHART_COLORS = ['#6366F1', '#38BDF8', '#34D399', '#FBBF24', '#FB7185', '#A78BFA'] as const;

export const DEFAULT_CHART_PAYLOAD: ChartPayload = {
  title: '분기별 성과 지표',
  kind: 'bar',
  data: [
    { label: '1분기', value: 42 },
    { label: '2분기', value: 68 },
    { label: '3분기', value: 57 },
    { label: '4분기', value: 84 },
  ],
};

export function normalizeChartPayload(raw: unknown): ChartPayload {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_CHART_PAYLOAD, data: DEFAULT_CHART_PAYLOAD.data.map((d) => ({ ...d })) };
  }
  const obj = raw as Record<string, any>;
  const validKinds: ChartKind[] = ['bar', 'line', 'area', 'pie'];
  const kind: ChartKind = validKinds.includes(obj.kind) ? obj.kind : 'bar';
  const title = typeof obj.title === 'string' && obj.title.trim() ? obj.title : DEFAULT_CHART_PAYLOAD.title;
  const rawData = Array.isArray(obj.data) && obj.data.length > 0 ? obj.data : DEFAULT_CHART_PAYLOAD.data;
  const data: ChartDatum[] = rawData.map((item: any, idx: number) => ({
    label: typeof item?.label === 'string' ? item.label : `항목 ${idx + 1}`,
    value: Number.isFinite(Number(item?.value)) ? Number(item.value) : 0,
  }));
  return { title, kind, data };
}

export function createDefaultChartPayloadJson(): string {
  return JSON.stringify(DEFAULT_CHART_PAYLOAD);
}

export type SerializedChartNode = Spread<
  {
    payload: string;
  },
  SerializedLexicalNode
>;

const ChartComponent: React.FC<{
  nodeKey: NodeKey;
  payload: string;
}> = ({ nodeKey, payload }) => {
  const [editor] = useLexicalComposerContext();
  const [chart, setChart] = useState<ChartPayload>(() => {
    try {
      return normalizeChartPayload(JSON.parse(payload));
    } catch {
      return normalizeChartPayload(null);
    }
  });
  const [isDataEditorOpen, setIsDataEditorOpen] = useState(false);
  const hostRef = useRef<HTMLDivElement | null>(null);

  const commitChart = useCallback(
    (next: ChartPayload) => {
      setChart(next);
      const serialized = JSON.stringify(next);
      editor.update(() => {
        const node = $getNodeByKey(nodeKey);
        if ($isChartNode(node)) {
          node.setPayload(serialized);
        }
      });
    },
    [editor, nodeKey]
  );

  const handleCopyObject = useCallback(
    (cut = false) => {
      const serializedNode: SerializedChartNode = {
        type: 'chart-block',
        version: 1,
        payload: JSON.stringify(chart),
      };
      try {
        window.dispatchEvent(
          new CustomEvent('lexical:object-clipboard-write', {
            detail: { node: serializedNode, cut, nodeKey },
          })
        );
      } catch {}
      if (cut) {
        editor.update(() => {
          const node = $getNodeByKey(nodeKey);
          if (node) node.remove();
        });
      }
    },
    [chart, editor, nodeKey]
  );

  const handleDelete = useCallback(() => {
    editor.update(() => {
      const node = $getNodeByKey(nodeKey);
      if (node) node.remove();
    });
  }, [editor, nodeKey]);

  const handleExportSvg = useCallback(() => {
    const svgEl = hostRef.current?.querySelector('svg');
    if (!svgEl) return;
    const serializer = new XMLSerializer();
    const blob = new Blob([serializer.serializeToString(svgEl)], {
      type: 'image/svg+xml;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chart-${Date.now()}.svg`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, []);

  const iconBtn = (active = false) =>
    `w-6 h-6 rounded flex items-center justify-center transition cursor-pointer ${
      active
        ? 'bg-[var(--accent-primary)]/20 text-[var(--accent-primary)]'
        : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.06]'
    }`;

  return (
    <div
      ref={hostRef}
      data-lexical-chart-node="true"
      data-lexical-object-key={nodeKey}
      contentEditable={false}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'move';
        try {
          e.dataTransfer.setData('application/x-aipodium-node-key', nodeKey);
          e.dataTransfer.setData('text/plain', nodeKey);
        } catch {}
      }}
      className="group my-4 rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] overflow-hidden select-none"
    >
      {/* Icon-Only Chart Utility Toolbar */}
      <div className="h-8 px-2.5 bg-[var(--bg-elevated)] border-b border-[var(--border-hairline)] flex items-center justify-between gap-2 print:hidden">
        <input
          type="text"
          value={chart.title}
          onChange={(e) => commitChart({ ...chart, title: e.target.value })}
          placeholder="차트 제목..."
          className="bg-transparent text-xs font-medium text-[var(--text-main)] focus:outline-none min-w-0 flex-1"
        />

        <div className="flex items-center gap-0.5 shrink-0">
          {(
            [
              { id: 'bar', label: '막대 차트', Icon: BarChart3 },
              { id: 'line', label: '선형 차트', Icon: LineChartIcon },
              { id: 'area', label: '영역 차트', Icon: AreaChartIcon },
              { id: 'pie', label: '원형 차트', Icon: PieChartIcon },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => commitChart({ ...chart, kind: id })}
              className={iconBtn(chart.kind === id)}
              title={label}
              aria-label={label}
            >
              <Icon className="w-3.5 h-3.5" />
            </button>
          ))}

          <div className="w-px h-3.5 bg-white/[0.08] mx-0.5" />

          <button
            type="button"
            onClick={() => setIsDataEditorOpen((v) => !v)}
            className={iconBtn(isDataEditorOpen)}
            title="데이터 편집"
            aria-label="데이터 편집"
          >
            <Table2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleExportSvg}
            className={iconBtn(false)}
            title="SVG 내보내기"
            aria-label="SVG 내보내기"
          >
            <Download className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleCopyObject(false)}
            className={iconBtn(false)}
            title="차트 복사"
            aria-label="차트 복사"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleCopyObject(true)}
            className={iconBtn(false)}
            title="차트 잘라내기"
            aria-label="차트 잘라내기"
          >
            <Scissors className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleDelete}
            className="w-6 h-6 rounded flex items-center justify-center text-[var(--text-muted)] hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
            title="차트 삭제"
            aria-label="차트 삭제"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Chart Canvas */}
      <div className="p-4 h-[260px] w-full bg-[var(--bg-editor)]/40">
        <ResponsiveContainer width="100%" height="100%">
          {chart.kind === 'line' ? (
            <LineChart data={chart.data} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
              <XAxis dataKey="label" tick={{ fill: '#94A3B8', fontSize: 11 }} stroke="rgba(255,255,255,0.1)" />
              <YAxis tick={{ fill: '#94A3B8', fontSize: 11 }} stroke="rgba(255,255,255,0.1)" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#121214',
                  border: '1px solid #222226',
                  borderRadius: '8px',
                  fontSize: '11px',
                }}
              />
              <Line
                type="monotone"
                dataKey="value"
                stroke="#6366F1"
                strokeWidth={2.5}
                dot={{ r: 4, fill: '#38BDF8' }}
              />
            </LineChart>
          ) : chart.kind === 'area' ? (
            <AreaChart data={chart.data} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
              <XAxis dataKey="label" tick={{ fill: '#94A3B8', fontSize: 11 }} stroke="rgba(255,255,255,0.1)" />
              <YAxis tick={{ fill: '#94A3B8', fontSize: 11 }} stroke="rgba(255,255,255,0.1)" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#121214',
                  border: '1px solid #222226',
                  borderRadius: '8px',
                  fontSize: '11px',
                }}
              />
              <Area
                type="monotone"
                dataKey="value"
                stroke="#38BDF8"
                fill="rgba(56, 189, 248, 0.2)"
                strokeWidth={2}
              />
            </AreaChart>
          ) : chart.kind === 'pie' ? (
            <PieChart>
              <Tooltip
                contentStyle={{
                  backgroundColor: '#121214',
                  border: '1px solid #222226',
                  borderRadius: '8px',
                  fontSize: '11px',
                }}
              />
              <Pie
                data={chart.data}
                dataKey="value"
                nameKey="label"
                cx="50%"
                cy="50%"
                outerRadius={86}
                label={({ name, percent }) => `${name} ${Math.round((percent || 0) * 100)}%`}
              >
                {chart.data.map((_entry, idx) => (
                  <Cell key={`cell-${idx}`} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                ))}
              </Pie>
            </PieChart>
          ) : (
            <BarChart data={chart.data} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
              <XAxis dataKey="label" tick={{ fill: '#94A3B8', fontSize: 11 }} stroke="rgba(255,255,255,0.1)" />
              <YAxis tick={{ fill: '#94A3B8', fontSize: 11 }} stroke="rgba(255,255,255,0.1)" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#121214',
                  border: '1px solid #222226',
                  borderRadius: '8px',
                  fontSize: '11px',
                }}
              />
              <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                {chart.data.map((_entry, idx) => (
                  <Cell key={`bar-${idx}`} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>

      {/* Collapsible Inline Data Editor */}
      {isDataEditorOpen && (
        <div className="border-t border-[var(--border-hairline)] bg-[var(--bg-main)] px-3 py-2.5 space-y-1.5 print:hidden">
          {chart.data.map((row, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="text"
                value={row.label}
                onChange={(e) => {
                  const nextData = chart.data.map((d, i) =>
                    i === idx ? { ...d, label: e.target.value } : d
                  );
                  commitChart({ ...chart, data: nextData });
                }}
                className="flex-1 bg-[var(--bg-surface)] border border-[var(--border-color)] rounded px-2 py-1 text-xs text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-primary)]"
                placeholder="항목명"
              />
              <input
                type="number"
                value={row.value}
                onChange={(e) => {
                  const nextData = chart.data.map((d, i) =>
                    i === idx ? { ...d, value: Number(e.target.value) || 0 } : d
                  );
                  commitChart({ ...chart, data: nextData });
                }}
                className="w-24 bg-[var(--bg-surface)] border border-[var(--border-color)] rounded px-2 py-1 text-xs font-mono text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-primary)]"
                placeholder="값"
              />
              <button
                type="button"
                disabled={chart.data.length <= 1}
                onClick={() => {
                  const nextData = chart.data.filter((_, i) => i !== idx);
                  commitChart({ ...chart, data: nextData });
                }}
                className="w-6 h-6 rounded flex items-center justify-center text-[var(--text-muted)] hover:text-rose-400 hover:bg-rose-500/10 disabled:opacity-30 cursor-pointer"
                title="항목 삭제"
                aria-label="항목 삭제"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              commitChart({
                ...chart,
                data: [...chart.data, { label: `항목 ${chart.data.length + 1}`, value: 50 }],
              })
            }
            className="h-6 px-2 rounded bg-white/[0.05] hover:bg-white/[0.1] text-[11px] text-[var(--text-secondary)] flex items-center gap-1 cursor-pointer transition"
          >
            <Plus className="w-3 h-3" />
            <span>데이터 행 추가</span>
          </button>
        </div>
      )}
    </div>
  );
};

export class ChartNode extends DecoratorNode<React.ReactElement> {
  __payload: string;

  static getType(): string {
    return 'chart-block';
  }

  static clone(node: ChartNode): ChartNode {
    return new ChartNode(node.__payload, node.__key);
  }

  static importJSON(serializedNode: SerializedChartNode): ChartNode {
    return $createChartNode(serializedNode.payload);
  }

  static importDOM(): DOMConversionMap | null {
    return {
      div: (domNode: HTMLElement) => {
        const raw = domNode.getAttribute('data-chart-payload');
        if (!raw) return null;
        return {
          conversion: () => ({
            node: $createChartNode(raw),
          }),
          priority: 2,
        };
      },
    };
  }

  constructor(payload?: string, key?: NodeKey) {
    super(key);
    if (payload) {
      try {
        this.__payload = JSON.stringify(normalizeChartPayload(JSON.parse(payload)));
      } catch {
        this.__payload = createDefaultChartPayloadJson();
      }
    } else {
      this.__payload = createDefaultChartPayloadJson();
    }
  }

  exportJSON(): SerializedChartNode {
    return {
      type: 'chart-block',
      version: 1,
      payload: this.__payload,
    };
  }

  exportDOM(): DOMExportOutput {
    const div = document.createElement('div');
    div.setAttribute('data-chart-payload', this.__payload);
    return { element: div };
  }

  createDOM(_config: EditorConfig): HTMLElement {
    const div = document.createElement('div');
    div.className = 'lexical-chart-host';
    return div;
  }

  updateDOM(): false {
    return false;
  }

  getPayload(): string {
    return this.__payload;
  }

  setPayload(payload: string): void {
    this.getWritable().__payload = payload;
  }

  isInline(): false {
    return false;
  }

  decorate(_editor: LexicalEditor, _config: EditorConfig): React.ReactElement {
    return <ChartComponent nodeKey={this.__key} payload={this.__payload} />;
  }
}

export function $createChartNode(payload?: string): ChartNode {
  return new ChartNode(payload);
}

export function $isChartNode(node: LexicalNode | null | undefined): node is ChartNode {
  return node instanceof ChartNode;
}
