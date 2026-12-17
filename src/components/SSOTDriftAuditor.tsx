import React, { useState, useMemo, useEffect } from 'react';
import {
  FileCheck2,
  Check,
  X,
  Copy,
  Download,
  ChevronRight
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { getDocModalsTranslations } from '../locales/docModalsLocale';
import {
  SSOTDriftIssue,
  SSOTAuditSummary,
  analyzeSSOTDriftLocally,
  applySSOTReconciliation
} from '../utils/ssotDriftEngine';

interface SSOTDriftAuditorProps {
  content: string;
  onUpdateContent: (newContent: string) => void;
  onJumpToLine?: (line: number) => void;
  onClose: () => void;
  apiKey?: string;
  model?: string;
  isDarkTheme?: boolean;
}

export const SSOTDriftAuditor: React.FC<SSOTDriftAuditorProps> = ({
  content,
  onUpdateContent,
  onJumpToLine,
  onClose,
  apiKey,
  model,
  isDarkTheme = true
}) => {
  const { language } = useLanguage();
  const t = getDocModalsTranslations(language).driftAuditor;
  const [filterType, setFilterType] = useState<string>('all');
  const [isAiScanning, setIsAiScanning] = useState<boolean>(false);
  const [auditResult, setAuditResult] = useState<SSOTAuditSummary>(() =>
    analyzeSSOTDriftLocally(content)
  );
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(new Set());
  const [copiedReport, setCopiedReport] = useState<boolean>(false);
  const [isSummaryOpen, setIsSummaryOpen] = useState<boolean>(false);

  // Synchronize local audit whenever content changes
  useEffect(() => {
    if (!isAiScanning) {
      setAuditResult(analyzeSSOTDriftLocally(content));
    }
  }, [content, isAiScanning]);

  // Fast local re-scan
  const handleLocalRescan = () => {
    const res = analyzeSSOTDriftLocally(content);
    setAuditResult(res);
  };

  // Deep AI Audit scan
  const handleDeepAiScan = async () => {
    setIsAiScanning(true);
    try {
      const resp = await fetch('/api/ssot/audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          document: content,
          apiKey,
          model: model || 'gemini-3.1-pro-preview'
        })
      });

      if (!resp.ok) {
        throw new Error('AI Scan request failed');
      }

      const data = await resp.json();
      if (data.fallbackToLocal || !data.issues) {
        // Fallback to local heuristic
        handleLocalRescan();
      } else {
        setAuditResult({
          score: data.score ?? 85,
          status: data.status ?? 'healthy',
          criticalCount: data.criticalCount ?? 0,
          warningCount: data.warningCount ?? 0,
          infoCount: data.infoCount ?? 0,
          issues: data.issues || [],
          analyzedAt: data.analyzedAt || new Date().toLocaleTimeString(),
          isAiEnhanced: true
        });
      }
    } catch {
      handleLocalRescan();
    } finally {
      setIsAiScanning(false);
    }
  };

  // Apply single reconciliation
  const handleApplyFix = (issue: SSOTDriftIssue) => {
    if (!issue.reconciliationPatch) return;
    const updated = applySSOTReconciliation(content, issue.reconciliationPatch);
    onUpdateContent(updated);

    // Mark as dismissed and re-run quick scan on new content
    setDismissedIds((prev) => new Set([...prev, issue.id]));
    setTimeout(() => {
      const refreshed = analyzeSSOTDriftLocally(updated);
      setAuditResult(refreshed);
    }, 50);
  };

  // Apply all reconciliations
  const handleApplyAllFixes = () => {
    let current = content;
    const applicableIssues = auditResult.issues.filter(
      (iss) => !dismissedIds.has(iss.id) && iss.reconciliationPatch
    );

    applicableIssues.forEach((iss) => {
      if (iss.reconciliationPatch) {
        current = applySSOTReconciliation(current, iss.reconciliationPatch);
      }
    });

    onUpdateContent(current);
    const newDismissed = new Set(dismissedIds);
    applicableIssues.forEach((iss) => newDismissed.add(iss.id));
    setDismissedIds(newDismissed);

    setTimeout(() => {
      setAuditResult(analyzeSSOTDriftLocally(current));
    }, 50);
  };

  // Dismiss issue
  const handleDismiss = (id: string) => {
    setDismissedIds((prev) => new Set([...prev, id]));
  };

  // Copy Markdown Report
  const handleCopyReport = () => {
    const activeIssues = auditResult.issues.filter((iss) => !dismissedIds.has(iss.id));
    const reportMd = `# ${t.reportTitle}
- **${t.reportDate}**: ${auditResult.analyzedAt}
- **${t.reportScore}**: ${t.reportScoreValue(auditResult.score)}
- **${t.reportCount}**: ${t.reportCountValue(activeIssues.length, auditResult.criticalCount, auditResult.warningCount)}

## ${t.reportIssuesHeading}
${
  activeIssues.length === 0
    ? t.reportNoIssues
    : activeIssues
        .map(
          (iss, idx) => `### ${idx + 1}. [${iss.severity === 'critical' ? t.severityCritical : iss.severity === 'warning' ? t.severityWarning : t.severityInfo}] ${iss.title}
- **${t.reportLocation}**: ${t.reportLine(iss.location.line)} (\`${iss.location.text}\`)
- **${t.reportDescription}**: ${iss.description}
- **${t.reportFix}**: ${iss.suggestedFix}
`
        )
        .join('\n')
}
`;
    navigator.clipboard.writeText(reportMd);
    setCopiedReport(true);
    setTimeout(() => setCopiedReport(false), 2000);
  };

  // Export structured CSV Report
  const handleExportCsv = () => {
    const active = auditResult.issues.filter((iss) => !dismissedIds.has(iss.id));
    const escapeCsv = (str: string | number | undefined) => {
      if (str === undefined || str === null) return '""';
      const formatted = String(str).replace(/"/g, '""');
      return `"${formatted}"`;
    };

    const isEn = language === 'en';
    const headers = isEn
      ? ['ID', 'Severity', 'Category', 'Title', 'Line', 'Excerpt', 'Description', 'Suggested Fix', 'Patch Available']
      : ['아이디', '심각도', '구분', '제목', '행번호', '발췌문', '설명', '권장해결방안', '자동화해가능여부'];

    const metaRows = [
      [escapeCsv(isEn ? '# Document Conformance Audit Report' : '# 기준 문서 적합성 검사 분석 보고서')],
      [escapeCsv(isEn ? `# Audited At: ${auditResult.analyzedAt}` : `# 점검 일시: ${auditResult.analyzedAt}`)],
      [escapeCsv(isEn ? `# Conformance Score: ${auditResult.score} / 100` : `# 적합성 점수: ${auditResult.score} / 100점`)],
      [escapeCsv(isEn ? `# Status: ${statusConfig.label}` : `# 진단 판정: ${statusConfig.label}`)],
      [escapeCsv(isEn ? `# Total Issues: ${active.length}` : `# 감지 불일치: ${active.length}건`)],
      ['']
    ];

    const dataRows = active.map((iss) => {
      const severityLabel =
        iss.severity === 'critical'
          ? t.severityCritical
          : iss.severity === 'warning'
          ? t.severityWarning
          : t.severityInfo;

      const typeLabel = (() => {
        switch (iss.type) {
          case 'timeline':
            return t.categoryTimeline;
          case 'metric':
            return t.categoryMetric;
          case 'task':
            return t.categoryTask;
          case 'ambiguity':
            return t.categoryAmbiguity;
          default:
            return iss.type;
        }
      })();

      return [
        escapeCsv(iss.id),
        escapeCsv(severityLabel),
        escapeCsv(typeLabel),
        escapeCsv(iss.title),
        escapeCsv(iss.location.line),
        escapeCsv(iss.location.text || ''),
        escapeCsv(iss.description),
        escapeCsv(iss.suggestedFix),
        escapeCsv(iss.reconciliationPatch ? (isEn ? 'Yes' : '가능') : (isEn ? 'No' : '불가'))
      ];
    });

    const csvContent =
      '\uFEFF' +
      [
        ...metaRows.map((r) => r.join(',')),
        headers.join(','),
        ...dataRows.map((r) => r.join(','))
      ].join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const downloadLink = document.createElement('a');
    const timestamp = new Date().toISOString().slice(0, 10);
    downloadLink.href = url;
    downloadLink.download = `ssot_conformance_report_${timestamp}.csv`;
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);
    URL.revokeObjectURL(url);
  };

  // Filter issues
  const visibleIssues = useMemo(() => {
    return auditResult.issues.filter((iss) => {
      if (dismissedIds.has(iss.id)) return false;
      if (filterType === 'all') return true;
      if (filterType === 'critical') return iss.severity === 'critical';
      if (filterType === 'warning') return iss.severity === 'warning';
      return iss.type === filterType;
    });
  }, [auditResult.issues, dismissedIds, filterType]);

  const statusConfig = {
    pristine: {
      dot: 'bg-[var(--secondary-accent)]',
      color: 'text-[var(--secondary-accent)]',
      label: t.statusPristine
    },
    healthy: {
      dot: 'bg-[var(--accent-primary)]',
      color: 'text-[var(--accent-primary)]',
      label: t.statusHealthy
    },
    warning: {
      dot: 'bg-amber-400',
      color: 'text-amber-400',
      label: t.severityWarning
    },
    critical: {
      dot: 'bg-rose-400',
      color: 'text-rose-400',
      label: t.severityCritical
    }
  }[auditResult.status];

  // Active non-dismissed issues
  const activeIssues = useMemo(() => {
    return auditResult.issues.filter((iss) => !dismissedIds.has(iss.id));
  }, [auditResult.issues, dismissedIds]);

  // Reconcilable issues count
  const reconcilableCount = useMemo(() => {
    return activeIssues.filter((iss) => Boolean(iss.reconciliationPatch)).length;
  }, [activeIssues]);

  // Document total line count
  const totalDocLines = useMemo(() => {
    return content ? content.split('\n').length : 0;
  }, [content]);

  // Category conformance rates for lightweight progress bars
  const categoryRows = useMemo(() => {
    const categories = [
      { key: 'timeline', label: t.categoryTimeline },
      { key: 'metric', label: t.categoryMetric },
      { key: 'task', label: t.categoryTask },
      { key: 'ambiguity', label: t.categoryAmbiguity }
    ];

    return categories.map(({ key, label }) => {
      const inType = activeIssues.filter((i) => i.type === key);
      const crit = inType.filter((i) => i.severity === 'critical').length;
      const warn = inType.filter((i) => i.severity === 'warning').length;
      const inf = inType.filter((i) => i.severity === 'info').length;
      return {
        key,
        label,
        score: Math.max(0, 100 - crit * 40 - warn * 20 - inf * 8)
      };
    });
  }, [activeIssues, t]);

  const severityLabel = (severity: SSOTDriftIssue['severity']) =>
    severity === 'critical' ? t.severityCritical : severity === 'warning' ? t.severityWarning : t.severityInfo;

  const severityDot = (severity: SSOTDriftIssue['severity']) =>
    severity === 'critical' ? 'bg-rose-400' : severity === 'warning' ? 'bg-amber-400' : 'bg-[var(--accent-primary)]';

  const iconButton =
    'p-1.5 rounded text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.06] transition cursor-pointer';
  const textButton =
    'px-2 py-0.5 rounded text-[11px] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.06] transition cursor-pointer whitespace-nowrap disabled:opacity-50';

  return (
    <div
      role="complementary"
      aria-label={t.title}
      className="relative flex flex-col h-full bg-[var(--bg-sidebar)] border-l border-[var(--border-hairline)] w-full max-w-[400px] md:w-[360px] shrink-0 z-30 select-none text-[var(--text-muted)]"
    >
      {/* Header */}
      <div className="h-9 px-3 bg-[var(--bg-surface)] border-b border-[var(--border-hairline)] flex items-center justify-between shrink-0 gap-2">
        <h3 className="text-xs font-medium text-[var(--text-main)] flex items-center gap-1.5 min-w-0">
          <span className="truncate">{t.title}</span>
          {auditResult.isAiEnhanced && (
            <span className="text-[10px] bg-[var(--accent-primary)]/10 text-[var(--accent-primary)] border border-[var(--accent-primary)]/25 px-1 rounded shrink-0">
              {t.aiBadge}
            </span>
          )}
        </h3>
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={handleCopyReport}
            className={iconButton}
            title={copiedReport ? t.copied : t.copyReportTitle}
            aria-label={t.copyReportTitle}
          >
            {copiedReport ? <Check className="w-3.5 h-3.5 text-[var(--secondary-accent)]" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className={iconButton}
            title={t.exportReportTitle}
            aria-label={t.exportReportTitle}
          >
            <Download className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={onClose} className={iconButton} title={t.close} aria-label={t.close}>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Summary bar */}
      <div className="px-3 py-1.5 border-b border-[var(--border-hairline)] shrink-0 flex items-center justify-between gap-2 bg-[var(--bg-editor)]">
        <div className="flex items-center gap-1.5 min-w-0 text-[11px] font-mono text-[var(--text-main)]">
          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusConfig.dot}`} aria-hidden="true" />
          <span className="truncate" title={statusConfig.label}>
            {t.summaryLine(
              auditResult.score,
              auditResult.criticalCount,
              auditResult.warningCount,
              auditResult.infoCount
            )}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleDeepAiScan}
            disabled={isAiScanning}
            className={textButton}
            title={t.aiScanTitle}
          >
            {isAiScanning ? t.aiScanning : t.aiScanShort}
          </button>
          <button type="button" onClick={handleLocalRescan} className={textButton} title={t.rescan}>
            {t.rescanShort}
          </button>
          {reconcilableCount > 0 && (
            <button type="button" onClick={handleApplyAllFixes} className={textButton} title={t.applyAllTitle}>
              {t.applyAllShort}
            </button>
          )}
        </div>
      </div>

      {/* Filter Tabs */}
      <div
        className="px-2 h-9 bg-[var(--bg-sidebar)] border-b border-[var(--border-hairline)] flex items-center gap-0.5 overflow-x-auto shrink-0 scrollbar-none text-xs"
        onWheel={(e) => {
          if (e.deltaY !== 0) {
            e.currentTarget.scrollLeft += e.deltaY;
          }
        }}
      >
        {[
          { id: 'all', label: t.filterAll },
          { id: 'critical', label: t.filterCritical },
          { id: 'timeline', label: t.filterTimeline },
          { id: 'metric', label: t.filterMetric },
          { id: 'task', label: t.filterTask },
          { id: 'ambiguity', label: t.filterAmbiguity }
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilterType(tab.id)}
            className={`px-2 h-full border-b-2 transition shrink-0 cursor-pointer text-[11px] whitespace-nowrap ${
              filterType === tab.id
                ? 'border-[var(--accent-primary)] text-[var(--text-main)] font-medium'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Issue list */}
      <div className="flex-1 overflow-y-auto min-h-0 select-text bg-[var(--bg-surface)]">
        <div className="border-b border-white/[0.06]">
          <button
            type="button"
            onClick={() => setIsSummaryOpen((open) => !open)}
            aria-expanded={isSummaryOpen}
            className="w-full px-3 py-1.5 flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
          >
            <ChevronRight className={`w-3 h-3 transition-transform ${isSummaryOpen ? 'rotate-90' : ''}`} />
            <span>{t.showSummary}</span>
            <span className="ml-auto font-mono text-[10px] text-[var(--text-tertiary)]">
              {t.totalLinesScanned(totalDocLines)}
            </span>
          </button>
          {isSummaryOpen && (
            <div className="px-3 pb-2 space-y-1.5">
              {categoryRows.map((row) => (
                <div key={row.key} className="flex items-center gap-2 text-[11px]">
                  <span className="w-20 shrink-0 truncate">{row.label}</span>
                  <div className="flex-1 h-1 bg-white/[0.06] rounded-full overflow-hidden">
                    <div
                      className={`h-full ${
                        row.score >= 85 ? 'bg-[var(--secondary-accent)]' : row.score >= 60 ? 'bg-amber-400' : 'bg-rose-400'
                      }`}
                      style={{ width: `${row.score}%` }}
                    />
                  </div>
                  <span className="w-8 text-right font-mono text-[var(--text-tertiary)]">{row.score}%</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {visibleIssues.length === 0 ? (
          <div className="py-8 px-4 flex flex-col items-center text-center">
            <FileCheck2 className="w-5 h-5 text-[var(--secondary-accent)] mb-2" />
            <h4 className="text-xs font-medium text-[var(--text-main)] mb-1">{t.emptyTitle}</h4>
            <p className="text-[11px] text-[var(--text-muted)] max-w-xs leading-relaxed">{t.emptyDesc}</p>
          </div>
        ) : (
          visibleIssues.map((issue) => (
            <div
              key={issue.id}
              className="px-3 py-2 border-b border-white/[0.06] hover:bg-[var(--bg-surface-hover)] transition"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${severityDot(issue.severity)}`}
                  role="img"
                  aria-label={severityLabel(issue.severity)}
                  title={severityLabel(issue.severity)}
                />
                <h4 className="text-xs font-medium text-[var(--text-main)] truncate flex-1 min-w-0" title={issue.title}>
                  {issue.title}
                </h4>
                {issue.location.line > 0 && (
                  <button
                    type="button"
                    onClick={() => onJumpToLine?.(issue.location.line)}
                    className="text-[10px] font-mono text-[var(--accent-primary)] hover:underline shrink-0 cursor-pointer"
                    title={t.jumpToLine}
                  >
                    {t.lineLabel(issue.location.line)}
                  </button>
                )}
                {issue.reconciliationPatch && (
                  <button
                    type="button"
                    onClick={() => handleApplyFix(issue)}
                    className={`${textButton} shrink-0`}
                    title={t.applyFixTitle}
                  >
                    {t.applyFix}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDismiss(issue.id)}
                  className={`${textButton} shrink-0`}
                  title={t.dismiss}
                >
                  {t.dismiss}
                </button>
              </div>
              <p className="mt-1 pl-3.5 text-[11px] text-[var(--text-muted)] leading-snug">{issue.description}</p>
              {issue.location.text && (
                <p className="mt-0.5 pl-3.5 font-mono text-[10px] text-[var(--text-tertiary)] truncate" title={issue.location.text}>
                  {issue.location.text}
                </p>
              )}
              <p className="mt-0.5 pl-3.5 text-[11px] text-[var(--text-secondary)] leading-snug">{issue.suggestedFix}</p>
            </div>
          ))
        )}
      </div>

      {/* Footer info */}
      <div className="h-7 px-3 bg-[var(--bg-surface)] border-t border-[var(--border-hairline)] flex items-center justify-between text-[10px] text-[var(--text-tertiary)] shrink-0 font-mono">
        <span className="truncate">{t.lastChecked(auditResult.analyzedAt)}</span>
      </div>
    </div>
  );
};
