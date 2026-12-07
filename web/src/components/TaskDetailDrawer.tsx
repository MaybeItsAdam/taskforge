import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Eye,
  EyeOff,
  Plus,
  X,
} from 'lucide-react';
import {
  BUDGET_LABELS,
  FORMAT_LABELS,
  SCORING_LABELS,
  type TaskRecord,
} from '../types';
import { buildGitHubIssueURL } from '../utils/filterEngine';
import { WaxSeal } from './WaxSeal';

interface TaskDetailDrawerProps {
  task: TaskRecord | null;
  inBriefcase: boolean;
  onClose: () => void;
  onToggleBriefcase: (taskId: string) => void;
}

export const TaskDetailDrawer: React.FC<TaskDetailDrawerProps> = ({
  task,
  inBriefcase,
  onClose,
  onToggleBriefcase,
}) => {
  const [hostOpen, setHostOpen] = useState(false);

  useEffect(() => {
    setHostOpen(false);
  }, [task?.id]);

  useEffect(() => {
    if (!task) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [task, onClose]);

  if (!task) return null;

  return (
    <div
      className="drawer-backdrop no-print"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={task.title}
    >
      <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <div>
            <div style={{ fontSize: 11, color: 'var(--ink-muted)', marginBottom: 3 }}>
              {task.source.origin} · <code>{task.id}</code>
            </div>
            <h2
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: 21,
                margin: 0,
                lineHeight: 1.2,
              }}
            >
              {task.title}
            </h2>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClose}
            aria-label="Close detail sheet"
          >
            <X size={18} />
          </button>
        </div>

        <div className="drawer-body">
          {/* Read-aloud Task Brief */}
          <div className="brief-box">
            <div className="brief-box-label">
              <WaxSeal size={24} label="TF" />
              <span>Official Task Brief (Read Aloud)</span>
            </div>
            <div>{task.objective}</div>
            {!task.tags.includes('prize') && (
              <div
                style={{
                  marginTop: 12,
                  fontSize: 12,
                  color: 'var(--ink-muted)',
                  borderTop: '1px dashed var(--border)',
                  paddingTop: 8,
                }}
              >
                Your time starts now.
              </div>
            )}
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`btn ${inBriefcase ? 'btn-ink' : 'btn-primary'}`}
              onClick={() => onToggleBriefcase(task.id)}
              style={{ flex: 1 }}
            >
              {inBriefcase ? <Check size={15} /> : <Plus size={15} />}
              <span>
                {inBriefcase ? 'In Event Briefcase' : 'Add to Event Briefcase'}
              </span>
            </button>
            <a
              href={buildGitHubIssueURL(task)}
              target="_blank"
              rel="noreferrer"
              className="btn"
            >
              <ExternalLink size={14} /> Suggest Edit
            </a>
          </div>

          {/* Specs */}
          <div className="spec-grid">
            <div className="spec-cell">
              <div className="spec-cell-k">Budget</div>
              <div className="spec-cell-v">
                {BUDGET_LABELS[task.constraints.budget_tier]} (~£
                {task.constraints.estimated_cost_gbp})
              </div>
            </div>
            <div className="spec-cell">
              <div className="spec-cell-k">Group Size</div>
              <div className="spec-cell-v">
                {task.constraints.group_size.min}–{task.constraints.group_size.max} ·{' '}
                {FORMAT_LABELS[task.constraints.group_size.format]}
              </div>
            </div>
            <div className="spec-cell">
              <div className="spec-cell-k">Duration / Prep</div>
              <div className="spec-cell-v">
                {task.constraints.duration_mins}m play ·{' '}
                {task.constraints.prep_time_mins}m prep
              </div>
            </div>
            <div className="spec-cell">
              <div className="spec-cell-k">Mess &amp; Setting</div>
              <div className="spec-cell-v">
                Level {task.constraints.mess_level}/5 ·{' '}
                {task.constraints.setting.join(', ')}
              </div>
            </div>
            <div className="spec-cell">
              <div className="spec-cell-k">Scoring</div>
              <div className="spec-cell-v">
                {SCORING_LABELS[task.judging.scoring_type]}
              </div>
            </div>
            <div className="spec-cell">
              <div className="spec-cell-k">Flags</div>
              <div className="spec-cell-v">
                {task.judging.tie_breaker_suitable ? 'Tie-Breaker · ' : ''}
                {task.constraints.requires_video ? 'Needs Video' : 'No Video Needed'}
              </div>
            </div>
          </div>

          {/* Props */}
          <div className="panel" style={{ padding: 14 }}>
            <div className="panel-title" style={{ marginBottom: 8, paddingBottom: 6 }}>
              <span>Required Props</span>
            </div>
            {task.props.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--ink-muted)', fontSize: 13 }}>
                No props required — ready to play anywhere.
              </p>
            ) : (
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13 }}>
                {task.props.map((p) => (
                  <li key={p.item} style={{ marginBottom: 4 }}>
                    <strong>{p.item}</strong>
                    {p.qty ? ` (×${p.qty})` : ''}
                    {!p.essential && (
                      <span style={{ color: 'var(--ink-muted)' }}> — optional</span>
                    )}
                    {p.substitutes.length > 0 && (
                      <span style={{ color: 'var(--ink-muted)' }}>
                        {' '}
                        [or: {p.substitutes.join(', ')}]
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Host Eyes Only */}
          <div className="host-eyes-box">
            <button
              type="button"
              className="host-eyes-toggle"
              onClick={() => setHostOpen((v) => !v)}
              aria-expanded={hostOpen}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                {hostOpen ? <Eye size={14} /> : <EyeOff size={14} />}
                Host Eyes Only (Setup, Loopholes &amp; Judging)
              </span>
              {hostOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>
            {hostOpen && (
              <div className="host-eyes-content">
                <div>
                  <h4>Win Condition</h4>
                  <p>{task.judging.win_condition}</p>
                </div>
                <div>
                  <h4>Setup Instructions</h4>
                  <p>{task.host_notes.setup_instructions}</p>
                </div>
                {task.host_notes.common_loopholes && (
                  <div>
                    <h4>Common Loopholes &amp; Rulings</h4>
                    <p>{task.host_notes.common_loopholes}</p>
                  </div>
                )}
                {task.host_notes.safety_warning &&
                  task.host_notes.safety_warning !== 'None.' && (
                    <div>
                      <h4>Safety Note</h4>
                      <p>{task.host_notes.safety_warning}</p>
                    </div>
                  )}
              </div>
            )}
          </div>

          {/* Tags */}
          <div className="chip-wrap">
            {task.tags.map((t) => (
              <span key={t} className="meta-pill">
                #{t}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
