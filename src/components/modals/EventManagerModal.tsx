import React from 'react';
import {
  CalendarDays,
  CalendarPlus,
  Clock,
  Download,
  FileText,
  Plus,
  RotateCw,
  Bot,
  Trash2,
  X
} from 'lucide-react';
import { ProjectEvent } from '../../types';
import { BaseModal } from '../ui/BaseModal';
import { useTranslation } from '../../context/LanguageContext';

export interface EventManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeSessionTitle?: string;
  projectEvents: ProjectEvent[];
  eventFilter: 'all' | 'milestone' | 'meeting' | 'deadline' | 'task';
  onFilterChange: (filter: 'all' | 'milestone' | 'meeting' | 'deadline' | 'task') => void;
  isExtractingEvents: boolean;
  onExtractEvents: () => void;
  onExportEventsToEditor: () => void;
  onExportEventsIcs: () => void;
  newEventTitle: string;
  onNewEventTitleChange: (value: string) => void;
  newEventDate: string;
  onNewEventDateChange: (value: string) => void;
  newEventType: 'milestone' | 'meeting' | 'deadline' | 'task';
  onNewEventTypeChange: (value: 'milestone' | 'meeting' | 'deadline' | 'task') => void;
  newEventPriority: 'high' | 'medium' | 'low';
  onNewEventPriorityChange: (value: 'high' | 'medium' | 'low') => void;
  newEventNotes: string;
  onNewEventNotesChange: (value: string) => void;
  onAddEvent: () => void;
  onToggleEventCompleted: (id: string) => void;
  onDeleteEvent: (id: string) => void;
}

export const EventManagerModal: React.FC<EventManagerModalProps> = ({
  isOpen,
  onClose,
  activeSessionTitle,
  projectEvents,
  eventFilter,
  onFilterChange,
  isExtractingEvents,
  onExtractEvents,
  onExportEventsToEditor,
  onExportEventsIcs,
  newEventTitle,
  onNewEventTitleChange,
  newEventDate,
  onNewEventDateChange,
  newEventType,
  onNewEventTypeChange,
  newEventPriority,
  onNewEventPriorityChange,
  newEventNotes,
  onNewEventNotesChange,
  onAddEvent,
  onToggleEventCompleted,
  onDeleteEvent
}) => {
  const { t: { docModals: { events: t } } } = useTranslation();
  if (!isOpen) return null;

  return (
    <BaseModal titleId="event-manager-title" onClose={onClose} className="max-w-2xl w-full p-5 space-y-4 max-h-[90vh] flex flex-col font-sans">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/[0.07] pb-3">
          <div className="flex items-center gap-2.5">
            <CalendarDays className="w-5 h-5 text-[var(--accent-primary)]" />
            <div>
              <h3 id="event-manager-title" className="font-semibold text-[var(--text-main)] text-sm tracking-tight">{t.title}</h3>
              <p className="text-[0.6875rem] text-[var(--text-muted)]">
                {t.project} <strong className="text-[var(--accent-primary)]">'{activeSessionTitle || t.defaultProject}'</strong> {t.projectSuffix}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[var(--text-muted)] hover:text-[var(--text-main)] p-1.5 rounded-lg hover:bg-white/[0.06] transition cursor-pointer"
            title={t.close}
            aria-label={t.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quick Actions Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[var(--bg-surface)] p-2.5 rounded-lg border border-white/[0.07]">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onExtractEvents}
              disabled={isExtractingEvents}
              className="px-3 py-1.5 rounded-lg bg-[var(--btn-primary-bg)] hover:bg-white disabled:opacity-50 text-[var(--btn-primary-fg)] text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer"
            >
              {isExtractingEvents ? (
                <RotateCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Bot className="w-3.5 h-3.5 text-[var(--btn-primary-fg)]" />
              )}
              <span>{t.extract}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onExportEventsToEditor}
              className="px-2.5 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-[var(--text-muted)] hover:text-[var(--text-main)] text-xs font-medium transition flex items-center gap-1.5 border border-white/[0.07] cursor-pointer"
              title={t.exportEditorTitle}
            >
              <FileText className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              <span>{t.exportEditor}</span>
            </button>
            <button
              type="button"
              onClick={onExportEventsIcs}
              className="px-2.5 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-[var(--text-muted)] hover:text-[var(--text-main)] text-xs font-medium transition flex items-center gap-1.5 border border-white/[0.07] cursor-pointer"
              title={t.exportCalendarTitle}
            >
              <Download className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              <span>{t.exportCalendar}</span>
            </button>
          </div>
        </div>

        {/* Add Event Form */}
        <div className="bg-[var(--bg-surface)] p-3.5 rounded-lg border border-white/[0.07] space-y-2.5">
          <div className="text-[0.6875rem] font-semibold text-[var(--text-main)] flex items-center gap-1.5">
            <CalendarPlus className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            <span>{t.addHeading}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <input
              type="text"
              value={newEventTitle}
              onChange={(e) => onNewEventTitleChange(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') onAddEvent(); }}
              placeholder={t.titlePlaceholder}
              className="sm:col-span-5 bg-[var(--bg-editor)] border border-white/[0.07] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-main)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[rgba(var(--accent-rgb),0.45)]"
            />
            <input
              type="date"
              value={newEventDate}
              onChange={(e) => onNewEventDateChange(e.target.value)}
              className="sm:col-span-3 bg-[var(--bg-editor)] border border-white/[0.07] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-main)] focus:outline-none focus:border-[rgba(var(--accent-rgb),0.45)] font-mono"
            />
            <select
              value={newEventType}
              onChange={(e) => onNewEventTypeChange(e.target.value as any)}
              className="sm:col-span-2 bg-[var(--bg-editor)] border border-white/[0.07] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-main)] focus:outline-none focus:border-[rgba(var(--accent-rgb),0.45)] cursor-pointer"
            >
              <option value="task">{t.types.task}</option>
              <option value="milestone">{t.types.milestone}</option>
              <option value="meeting">{t.types.meeting}</option>
              <option value="deadline">{t.types.deadline}</option>
            </select>
            <select
              value={newEventPriority}
              onChange={(e) => onNewEventPriorityChange(e.target.value as any)}
              className="sm:col-span-2 bg-[var(--bg-editor)] border border-white/[0.07] rounded-lg px-2 py-1.5 text-xs text-[var(--text-main)] focus:outline-none focus:border-[rgba(var(--accent-rgb),0.45)] cursor-pointer"
            >
              <option value="high">{t.priorities.high}</option>
              <option value="medium">{t.priorities.medium}</option>
              <option value="low">{t.priorities.low}</option>
            </select>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={newEventNotes}
              onChange={(e) => onNewEventNotesChange(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') onAddEvent(); }}
              placeholder={t.notesPlaceholder}
              className="flex-1 bg-[var(--bg-editor)] border border-white/[0.07] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-main)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[rgba(var(--accent-rgb),0.45)]"
            />
            <button
              type="button"
              onClick={onAddEvent}
              className="px-3.5 py-1.5 bg-[var(--btn-primary-bg)] hover:bg-white text-[var(--btn-primary-fg)] rounded-lg text-xs font-semibold transition flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t.add}</span>
            </button>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center justify-between text-xs border-b border-white/[0.07] pb-1.5">
          <div className="flex items-center gap-1">
            {(['all', 'milestone', 'task', 'meeting', 'deadline'] as const).map((filterKey) => (
              <button
                key={filterKey}
                type="button"
                onClick={() => onFilterChange(filterKey)}
                className={`px-2.5 py-1 rounded-lg text-[0.6875rem] font-medium transition cursor-pointer ${
                  eventFilter === filterKey
                    ? 'bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)] font-semibold'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.06]'
                }`}
              >
                {filterKey === 'all' ? t.all : t.types[filterKey]} ({filterKey === 'all' ? projectEvents.length : projectEvents.filter((e) => e.type === filterKey).length})
              </button>
            ))}
          </div>
          <span className="text-[0.6875rem] text-[var(--text-muted)] font-mono">
            {t.completed(projectEvents.filter((e) => e.completed).length, projectEvents.length)}
          </span>
        </div>

        {/* Event List */}
        <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-structural)] pr-1 min-h-[220px] max-h-[300px] custom-scrollbar">
          {projectEvents.length === 0 ? (
            <div className="text-center py-10 text-[var(--text-muted)] text-xs">
              {t.empty}
            </div>
          ) : (
            projectEvents
              .filter((e) => eventFilter === 'all' || e.type === eventFilter)
              .map((evt) => (
                <div
                  key={evt.id}
                  className={`py-2.5 px-2 transition flex items-center justify-between gap-3 rounded-lg hover:bg-white/[0.04] ${
                    evt.completed ? 'opacity-50' : ''
                  }`}
                >
                  <div className="flex items-center gap-2.5 flex-1 min-w-0">
                    <input
                      type="checkbox"
                      checked={evt.completed}
                      onChange={() => onToggleEventCompleted(evt.id)}
                      className="w-4 h-4 rounded border-white/[0.15] bg-[var(--bg-surface)] text-[var(--secondary-accent)] accent-[var(--secondary-accent)] focus:ring-0 cursor-pointer"
                    />
                    <div className="flex flex-col min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-xs font-semibold truncate ${
                            evt.completed ? 'line-through text-[var(--text-tertiary)]' : 'text-[var(--text-main)]'
                          }`}
                        >
                          {evt.title}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 text-[0.625rem] font-medium ${
                            evt.type === 'milestone'
                              ? 'text-[var(--accent-primary)]'
                              : evt.type === 'deadline'
                              ? 'text-rose-400'
                              : evt.type === 'meeting'
                              ? 'text-[var(--secondary-accent)]'
                              : 'text-[var(--text-muted)]'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              evt.type === 'milestone'
                                ? 'bg-[var(--accent-primary)]'
                                : evt.type === 'deadline'
                                ? 'bg-rose-400'
                                : evt.type === 'meeting'
                                ? 'bg-[var(--secondary-accent)]'
                                : 'bg-[var(--text-tertiary)]'
                            }`}
                          />
                          {t.types[evt.type]}
                        </span>
                        <span
                          className={`text-[0.5625rem] font-medium ${
                            evt.priority === 'high'
                              ? 'text-rose-400'
                              : evt.priority === 'medium'
                              ? 'text-amber-400'
                              : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {t.priorities[evt.priority]}
                        </span>
                      </div>
                      {evt.notes && (
                        <span className="text-[0.6875rem] text-[var(--text-muted)] truncate mt-0.5">{evt.notes}</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-xs font-mono text-[var(--text-muted)] flex items-center gap-1">
                      <Clock className="w-3 h-3 text-[var(--text-tertiary)]" />
                      {evt.date}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteEvent(evt.id)}
                      className="text-[var(--text-muted)] hover:text-rose-400 p-1 transition cursor-pointer"
                      title={t.delete}
                      aria-label={t.delete}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
          )}
        </div>

        {/* Modal Footer */}
        <div className="pt-3 border-t border-[var(--border-structural)] flex justify-between items-center text-xs">
          <span className="text-[var(--text-tertiary)] text-[0.6875rem]">
            {t.compatibility}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="bg-white/[0.04] hover:bg-white/[0.08] text-[var(--text-muted)] hover:text-[var(--text-main)] px-4 py-1.5 rounded-lg font-medium transition cursor-pointer border border-[var(--border-structural)]"
          >
            {t.close}
          </button>
        </div>
    </BaseModal>
  );
};
