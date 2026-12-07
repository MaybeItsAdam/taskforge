import React, { useEffect, useState } from 'react';
import {
  Check,
  LayoutGrid,
  List,
  PanelLeft,
  Plus,
  Search,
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
              placeholder="Search tasks, props, or shows..."
              value={filters.query}
              onChange={(e) =>
                onFiltersChange({ ...filters, query: e.target.value })
              }
            />
          </div>
        </div>

        <div className="toolbar-right">
          <span className="result-summary">
            {results.length.toLocaleString()} of {totalCount.toLocaleString()}
          </span>
          <div className="view-switcher" role="group" aria-label="View mode">
            <button
              type="button"
              className={viewMode === 'grid' ? 'active' : ''}
              onClick={() => onViewModeChange('grid')}
              aria-label="Grid view"
            >
              <LayoutGrid size={13} />
            </button>
            <button
              type="button"
              className={viewMode === 'table' ? 'active' : ''}
              onClick={() => onViewModeChange('table')}
              aria-label="Table view"
            >
              <List size={13} />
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
            const isPrize = task.tags.includes('prize');

            return (
              <article
                key={task.id}
                className="task-card"
                onClick={() => onSelectTask(task)}
              >
                <div className="task-card-top">
                  <div style={{ minWidth: 0 }}>
                    <h3 className="task-card-title">{task.title}</h3>
                    <div className="task-origin">{task.source.origin}</div>
                  </div>
                  <button
                    type="button"
                    className={`card-add-btn ${inBriefcase ? 'added' : ''}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleBriefcase(task.id);
                    }}
                    title={
                      inBriefcase
                        ? 'Remove from Event Briefcase'
                        : 'Add to Event Briefcase'
                    }
                    aria-label={
                      inBriefcase
                        ? `Remove ${task.title} from briefcase`
                        : `Add ${task.title} to briefcase`
                    }
                  >
                    {inBriefcase ? <Check size={14} /> : <Plus size={14} />}
                  </button>
                </div>

                <p className="task-objective">{task.objective}</p>

                <div className="task-card-meta-row">
                  <span
                    className={
                      task.constraints.budget_tier === 'free'
                        ? 'meta-free-text'
                        : ''
                    }
                  >
                    {BUDGET_LABELS[task.constraints.budget_tier]}
                  </span>
                  <span>·</span>
                  <span>
                    {task.constraints.group_size.min}–
                    {task.constraints.group_size.max}
                  </span>
                  <span>·</span>
                  <span>{task.constraints.duration_mins}m</span>
                  <span>·</span>
                  <span>Mess {task.constraints.mess_level}/5</span>
                </div>

                {(missingEssentialProps.length > 0 ||
                  task.judging.tie_breaker_suitable ||
                  isPrize) && (
                  <div className="card-flags-row">
                    {isPrize && <span className="quiet-tag">Prize</span>}
                    {task.judging.tie_breaker_suitable && (
                      <span className="quiet-tag crimson">Tie-Breaker</span>
                    )}
                    {missingEssentialProps.length > 0 && (
                      <span className="quiet-tag missing">
                        +{missingEssentialProps.length} missing:{' '}
                        {missingEssentialProps.join(', ')}
                      </span>
                    )}
                  </div>
                )}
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
                <th style={{ textAlign: 'right' }}>Briefcase</th>
              </tr>
            </thead>
            <tbody>
              {visibleResults.map(({ task, missingEssentialProps }) => {
                const inBriefcase = briefcaseIds.includes(task.id);
                return (
                  <tr
                    key={task.id}
                    onClick={() => onSelectTask(task)}
                    style={{ cursor: 'pointer' }}
                  >
                    <td>
                      <div
                        style={{
                          fontFamily: 'var(--font-mono)',
                          fontWeight: 700,
                        }}
                      >
                        {task.title}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                        {task.objective.slice(0, 100)}
                        {task.objective.length > 100 ? '…' : ''}
                      </div>
                      {missingEssentialProps.length > 0 && (
                        <span
                          className="quiet-tag missing"
                          style={{ marginTop: 4 }}
                        >
                          +{missingEssentialProps.length} missing:{' '}
                          {missingEssentialProps.join(', ')}
                        </span>
                      )}
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {BUDGET_LABELS[task.constraints.budget_tier]}
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {task.constraints.group_size.min}–
                      {task.constraints.group_size.max}{' '}
                      <span style={{ color: 'var(--ink-muted)', fontSize: 12 }}>
                        ({FORMAT_LABELS[task.constraints.group_size.format]})
                      </span>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {task.constraints.duration_mins}m
                    </td>
                    <td>{task.constraints.mess_level}/5</td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <button
                        type="button"
                        className={`card-add-btn ${inBriefcase ? 'added' : ''}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleBriefcase(task.id);
                        }}
                        aria-label={
                          inBriefcase
                            ? 'Remove from Event Briefcase'
                            : 'Add to Event Briefcase'
                        }
                      >
                        {inBriefcase ? <Check size={14} /> : <Plus size={14} />}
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
        <div style={{ textAlign: 'center', marginTop: 28 }}>
          <button
            type="button"
            className="btn"
            onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
          >
            Load {Math.min(PAGE_SIZE, remaining)} more ({remaining.toLocaleString()}{' '}
            remaining)
          </button>
        </div>
      )}
    </main>
  );
};
