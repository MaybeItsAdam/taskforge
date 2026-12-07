import React, { useEffect, useState } from 'react';
import {
  Check,
  Clock,
  LayoutGrid,
  List,
  PanelLeft,
  Plus,
  Search,
  Users,
} from 'lucide-react';
import {
  BUDGET_LABELS,
  FORMAT_LABELS,
  type EvaluatedTask,
  type FilterState,
  type TaskRecord,
} from '../types';
import { DEFAULT_FILTERS } from '../utils/filterEngine';

interface TaskBrowserProps {
  results: EvaluatedTask[];
  totalCount: number;
  filters: FilterState;
  onFiltersChange: (next: FilterState) => void;
  viewMode: 'grid' | 'table';
  onViewModeChange: (mode: 'grid' | 'table') => void;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  briefcaseIds: string[];
  onToggleBriefcase: (taskId: string) => void;
  onSelectTask: (task: TaskRecord) => void;
}

export const TaskBrowser: React.FC<TaskBrowserProps> = ({
  results,
  totalCount,
  filters,
  onFiltersChange,
  viewMode,
  onViewModeChange,
  sidebarOpen,
  onToggleSidebar,
  briefcaseIds,
  onToggleBriefcase,
  onSelectTask,
}) => {
  const PAGE_SIZE = 48;
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [filters, viewMode]);

  const visibleResults = results.slice(0, visibleCount);
  const remaining = Math.max(0, results.length - visibleResults.length);

  return (
    <main className="browser-main no-print">
      <div className="toolbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1 }}>
          <button
            type="button"
            className="btn btn-sm"
            onClick={onToggleSidebar}
            title={sidebarOpen ? 'Hide constraints sidebar' : 'Show constraints sidebar'}
          >
            <PanelLeft size={14} />
            <span>{sidebarOpen ? 'Hide Filters' : 'Filters'}</span>
          </button>

          <div className="search-box">
            <Search size={15} className="search-icon" />
            <input
              type="search"
              className="text-input"
              placeholder="Search tasks, props, tags (e.g. egg, blindfold, stealth)..."
              value={filters.query}
              onChange={(e) =>
                onFiltersChange({ ...filters, query: e.target.value })
              }
            />
          </div>
        </div>

        <div className="toolbar-right">
          <span className="result-summary">
            {results.length} / {totalCount} tasks
          </span>
          <div className="view-switcher" role="group" aria-label="View mode">
            <button
              type="button"
              className={viewMode === 'grid' ? 'active' : ''}
              onClick={() => onViewModeChange('grid')}
            >
              <LayoutGrid size={13} /> Grid
            </button>
            <button
              type="button"
              className={viewMode === 'table' ? 'active' : ''}
              onClick={() => onViewModeChange('table')}
            >
              <List size={13} /> Table
            </button>
          </div>
        </div>
      </div>

      {results.length === 0 ? (
        <div className="empty-state">
          <h3>No matching tasks</h3>
          <p>
            Try loosening your budget, group size, or switching prop matching to{' '}
            <strong>+1 item</strong>.
          </p>
          <button
            type="button"
            className="btn btn-ink"
            onClick={() => onFiltersChange(DEFAULT_FILTERS)}
          >
            Reset all constraints
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="task-grid">
          {visibleResults.map(({ task, missingEssentialProps }) => {
            const inBriefcase = briefcaseIds.includes(task.id);
            const propNames = task.props.map((p) => p.item);

            return (
              <article key={task.id} className="task-card">
                <div className="task-card-top">
                  <div>
                    <h3
                      className="task-card-title"
                      onClick={() => onSelectTask(task)}
                    >
                      {task.title}
                    </h3>
                    <div className="task-origin">{task.source.origin}</div>
                  </div>
                  <button
                    type="button"
                    className={`btn btn-sm ${inBriefcase ? 'btn-primary' : ''}`}
                    onClick={() => onToggleBriefcase(task.id)}
                    title={
                      inBriefcase
                        ? 'Remove from Event Briefcase'
                        : 'Add to Event Briefcase'
                    }
                  >
                    {inBriefcase ? <Check size={13} /> : <Plus size={13} />}
                    <span>{inBriefcase ? 'Added' : 'Briefcase'}</span>
                  </button>
                </div>

                <p className="task-objective">{task.objective}</p>

                <div className="meta-badges">
                  <span
                    className={`meta-pill ${
                      task.constraints.budget_tier === 'free' ? 'free' : ''
                    }`}
                  >
                    {BUDGET_LABELS[task.constraints.budget_tier]}
                  </span>
                  <span className="meta-pill">
                    <Users size={11} /> {task.constraints.group_size.min}–
                    {task.constraints.group_size.max} ·{' '}
                    {FORMAT_LABELS[task.constraints.group_size.format]}
                  </span>
                  <span className="meta-pill">
                    <Clock size={11} /> {task.constraints.duration_mins}m
                  </span>
                  <span className="meta-pill">
                    Mess {task.constraints.mess_level}/5
                  </span>
                  {task.judging.tie_breaker_suitable && (
                    <span className="meta-pill crimson">Tie-Breaker</span>
                  )}
                  {missingEssentialProps.length > 0 && (
                    <span className="meta-pill missing">
                      +{missingEssentialProps.length} missing:{' '}
                      {missingEssentialProps.join(', ')}
                    </span>
                  )}
                </div>

                <div className="task-props-line">
                  <strong>Props:</strong>{' '}
                  {propNames.length > 0 ? propNames.join(', ') : 'None required'}
                </div>

                <div className="task-card-footer">
                  <span style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                    {task.constraints.setting.join(' · ')}
                  </span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => onSelectTask(task)}
                  >
                    Inspect brief →
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="table-wrap">
          <table className="task-table">
            <thead>
              <tr>
                <th>Task</th>
                <th>Budget</th>
                <th>Group</th>
                <th>Time</th>
                <th>Mess</th>
                <th>Props</th>
                <th style={{ textAlign: 'right' }}>Briefcase</th>
              </tr>
            </thead>
            <tbody>
              {visibleResults.map(({ task, missingEssentialProps }) => {
                const inBriefcase = briefcaseIds.includes(task.id);
                return (
                  <tr key={task.id}>
                    <td>
                      <button
                        type="button"
                        onClick={() => onSelectTask(task)}
                        style={{
                          background: 'none',
                          border: 'none',
                          padding: 0,
                          textAlign: 'left',
                          fontFamily: 'var(--font-mono)',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        {task.title}
                      </button>
                      <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                        {task.objective.slice(0, 95)}
                        {task.objective.length > 95 ? '…' : ''}
                      </div>
                      {missingEssentialProps.length > 0 && (
                        <span
                          className="meta-pill missing"
                          style={{ marginTop: 4 }}
                        >
                          +{missingEssentialProps.length} missing:{' '}
                          {missingEssentialProps.join(', ')}
                        </span>
                      )}
                    </td>
                    <td>
                      <span
                        className={`meta-pill ${
                          task.constraints.budget_tier === 'free' ? 'free' : ''
                        }`}
                      >
                        {BUDGET_LABELS[task.constraints.budget_tier]}
                      </span>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {task.constraints.group_size.min}–
                      {task.constraints.group_size.max}
                      <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                        {FORMAT_LABELS[task.constraints.group_size.format]}
                      </div>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {task.constraints.duration_mins}m
                    </td>
                    <td>{task.constraints.mess_level}/5</td>
                    <td style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                      {task.props.length > 0
                        ? task.props.map((p) => p.item).join(', ')
                        : 'None'}
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <button
                        type="button"
                        className={`btn btn-sm ${inBriefcase ? 'btn-primary' : ''}`}
                        onClick={() => onToggleBriefcase(task.id)}
                      >
                        {inBriefcase ? <Check size={13} /> : <Plus size={13} />}
                        <span>{inBriefcase ? 'Added' : 'Add'}</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {remaining > 0 && (
        <div style={{ textAlign: 'center', marginTop: 22 }}>
          <button
            type="button"
            className="btn btn-ink"
            onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
          >
            Load {Math.min(PAGE_SIZE, remaining)} more ({remaining} remaining)
          </button>
        </div>
      )}
    </main>
  );
};
