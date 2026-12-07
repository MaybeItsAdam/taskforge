import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Briefcase,
  FileText,
  GripVertical,
  Printer,
  Trash2,
} from 'lucide-react';
import { BUDGET_LABELS, FORMAT_LABELS, type TaskRecord } from '../types';
import { aggregateBriefcaseProps } from '../utils/filterEngine';

interface BriefcaseViewProps {
  tasks: TaskRecord[];
  inventory: string[];
  onReorder: (nextIds: string[]) => void;
  onRemove: (taskId: string) => void;
  onClear: () => void;
  onInspect: (task: TaskRecord) => void;
  onPrint: (mode: 'slips' | 'master') => void;
  onGoBrowse: () => void;
}

export const BriefcaseView: React.FC<BriefcaseViewProps> = ({
  tasks,
  inventory,
  onReorder,
  onRemove,
  onClear,
  onInspect,
  onPrint,
  onGoBrowse,
}) => {
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const totalDuration = useMemo(
    () => tasks.reduce((sum, t) => sum + t.constraints.duration_mins, 0),
    [tasks]
  );

  const totalEstimatedCost = useMemo(
    () => tasks.reduce((sum, t) => sum + t.constraints.estimated_cost_gbp, 0),
    [tasks]
  );

  const aggregatedProps = useMemo(
    () => aggregateBriefcaseProps(tasks, inventory),
    [tasks, inventory]
  );

  const ownedProps = aggregatedProps.filter((p) => p.inInventory);
  const toBuyProps = aggregatedProps.filter((p) => !p.inInventory);

  const moveItem = (from: number, to: number) => {
    if (to < 0 || to >= tasks.length || from === to) return;
    const ids = tasks.map((t) => t.id);
    const [moved] = ids.splice(from, 1);
    ids.splice(to, 0, moved);
    onReorder(ids);
  };

  return (
    <div className="page-container no-print">
      <div className="page-header">
        <div>
          <h1 className="page-title">Event Briefcase</h1>
          <p className="page-subtitle">
            {tasks.length} task{tasks.length === 1 ? '' : 's'} · ~{totalDuration} mins
            total play time · Est. max cost £{totalEstimatedCost}
          </p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button
            type="button"
            className="btn btn-primary"
            disabled={tasks.length === 0}
            onClick={() => onPrint('slips')}
          >
            <Printer size={14} /> Print Fold-and-Seal Slips
          </button>
          <button
            type="button"
            className="btn btn-ink"
            disabled={tasks.length === 0}
            onClick={() => onPrint('master')}
          >
            <FileText size={14} /> Print Host Master Sheet
          </button>
          {tasks.length > 0 && (
            <button type="button" className="btn" onClick={onClear}>
              <Trash2 size={14} /> Clear
            </button>
          )}
        </div>
      </div>

      {tasks.length === 0 ? (
        <div className="empty-state">
          <Briefcase
            size={28}
            style={{ color: 'var(--ink-muted)', marginBottom: 8 }}
          />
          <h3>Your Event Briefcase is empty</h3>
          <p>
            Browse tasks and click <strong>+ Briefcase</strong> to assemble a
            complete game night, generate a consolidated prop list, and print
            fold-and-seal task slips.
          </p>
          <button type="button" className="btn btn-primary" onClick={onGoBrowse}>
            Browse Tasks
          </button>
        </div>
      ) : (
        <div className="briefcase-layout">
          {/* Left: Drag-and-Drop Run Order */}
          <section className="panel">
            <h2 className="panel-title">
              <span>Run Order (Drag or Reorder)</span>
              <span style={{ fontWeight: 400, color: 'var(--ink-muted)' }}>
                {tasks.length} rounds
              </span>
            </h2>

            <div className="run-order-list">
              {tasks.map((task, idx) => (
                <div
                  key={task.id}
                  className={`run-order-item ${dragIndex === idx ? 'dragging' : ''}`}
                  draggable
                  onDragStart={() => setDragIndex(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragIndex !== null && dragIndex !== idx) {
                      moveItem(dragIndex, idx);
                    }
                    setDragIndex(null);
                  }}
                  onDragEnd={() => setDragIndex(null)}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      cursor: 'grab',
                      color: 'var(--ink-muted)',
                    }}
                    title="Drag to reorder"
                  >
                    <GripVertical size={15} />
                    <span className="run-order-num">{idx + 1}</span>
                  </div>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <button
                      type="button"
                      onClick={() => onInspect(task)}
                      style={{
                        background: 'none',
                        border: 'none',
                        padding: 0,
                        textAlign: 'left',
                        fontFamily: 'var(--font-mono)',
                        fontWeight: 700,
                        fontSize: 15,
                        cursor: 'pointer',
                      }}
                    >
                      {task.title}
                    </button>
                    <div
                      style={{
                        fontSize: 12,
                        color: 'var(--ink-muted)',
                        marginTop: 2,
                      }}
                    >
                      {BUDGET_LABELS[task.constraints.budget_tier]} ·{' '}
                      {task.constraints.duration_mins}m ·{' '}
                      {FORMAT_LABELS[task.constraints.group_size.format]} · Mess{' '}
                      {task.constraints.mess_level}/5
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 4 }}>
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={idx === 0}
                      onClick={() => moveItem(idx, idx - 1)}
                      aria-label="Move up"
                    >
                      <ArrowUp size={13} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={idx === tasks.length - 1}
                      onClick={() => moveItem(idx, idx + 1)}
                      aria-label="Move down"
                    >
                      <ArrowDown size={13} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onRemove(task.id)}
                      aria-label="Remove task"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Right: Consolidated Prop & Shopping List */}
          <section className="panel">
            <h2 className="panel-title">
              <span>Master Prop &amp; Shopping List</span>
              <span style={{ fontWeight: 400, color: 'var(--ink-muted)' }}>
                Est. £{totalEstimatedCost}
              </span>
            </h2>

            {aggregatedProps.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--ink-muted)', fontSize: 13 }}>
                Zero props needed for your selected tasks!
              </p>
            ) : (
              <>
                <div className="shopping-group">
                  <h3 className="shopping-group-title">
                    Need to Buy / Gather ({toBuyProps.length})
                  </h3>
                  {toBuyProps.length === 0 ? (
                    <p style={{ fontSize: 12, color: 'var(--ok-ink)', margin: 0 }}>
                      You already have every required prop in your inventory!
                    </p>
                  ) : (
                    toBuyProps.map((p) => (
                      <div key={p.item} className="shopping-item">
                        <div>
                          <strong>{p.item}</strong>
                          {p.totalQty ? ` (×${p.totalQty})` : ''}
                          {!p.essential && (
                            <span style={{ color: 'var(--ink-muted)' }}>
                              {' '}
                              (optional)
                            </span>
                          )}
                          <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                            For: {p.taskTitles.join(', ')}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {ownedProps.length > 0 && (
                  <div className="shopping-group">
                    <h3 className="shopping-group-title">
                      Already in Your Inventory ({ownedProps.length})
                    </h3>
                    {ownedProps.map((p) => (
                      <div key={p.item} className="shopping-item">
                        <div>
                          <span style={{ color: 'var(--ok-ink)', fontWeight: 600 }}>
                            ✓ {p.item}
                          </span>
                          {p.totalQty ? ` (×${p.totalQty})` : ''}
                          <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                            For: {p.taskTitles.join(', ')}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
