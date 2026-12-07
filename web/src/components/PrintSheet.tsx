import React from 'react';
import { FORMAT_LABELS, type TaskRecord } from '../types';
import { WaxSeal } from './WaxSeal';

interface PrintSheetProps {
  mode: 'slips' | 'master';
  tasks: TaskRecord[];
}

export const PrintSheet: React.FC<PrintSheetProps> = ({ mode, tasks }) => {
  if (tasks.length === 0) return null;

  if (mode === 'slips') {
    return (
      <div className="print-only">
        {tasks.map((task, idx) => (
          <section key={task.id} className="fold-slip">
            {/* Outside Flap (fold along middle dotted line) */}
            <div className="fold-slip-flap">
              <WaxSeal size={58} label={`#${idx + 1}`} />
              <div
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '13pt',
                  fontWeight: 700,
                  letterSpacing: '0.12em',
                  textTransform: 'uppercase',
                }}
              >
                Task {idx + 1}
              </div>
              <div style={{ fontSize: '8.5pt', color: '#555' }}>
                Fold along centre line · Seal flap before handing out
              </div>
            </div>

            {/* Inside Task Brief */}
            <div className="fold-slip-inside">
              <h2 className="fold-slip-title">
                Task #{idx + 1}: {task.title}
              </h2>
              <p className="fold-slip-objective">{task.objective}</p>
              <div className="fold-slip-meta">
                <strong>Your time starts now.</strong> · {task.constraints.duration_mins}{' '}
                mins · {FORMAT_LABELS[task.constraints.group_size.format]}
              </div>
            </div>
          </section>
        ))}
      </div>
    );
  }

  return (
    <div className="print-only master-sheet">
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '2px solid #000',
          paddingBottom: 8,
        }}
      >
        <div>
          <h1>TaskForge — Host Master Sheet</h1>
          <div style={{ fontSize: '9.5pt', color: '#444' }}>
            {tasks.length} tasks · Total play time:{' '}
            {tasks.reduce((s, t) => s + t.constraints.duration_mins, 0)} mins ·
            Host Eyes Only
          </div>
        </div>
        <WaxSeal size={42} label="TF" />
      </div>

      <table className="master-sheet-table">
        <thead>
          <tr>
            <th style={{ width: '5%' }}>#</th>
            <th style={{ width: '20%' }}>Task &amp; Timing</th>
            <th style={{ width: '28%' }}>Objective &amp; Win Condition</th>
            <th style={{ width: '17%' }}>Props</th>
            <th style={{ width: '30%' }}>Host Notes &amp; Loopholes</th>
          </tr>
        </thead>
        <tbody>
          {tasks.map((task, idx) => (
            <tr key={task.id}>
              <td>
                <strong>{idx + 1}</strong>
              </td>
              <td>
                <strong>{task.title}</strong>
                <div style={{ fontSize: '8.5pt', color: '#444', marginTop: 3 }}>
                  {task.constraints.duration_mins}m play /{' '}
                  {task.constraints.prep_time_mins}m prep
                  <br />
                  {FORMAT_LABELS[task.constraints.group_size.format]} · Mess{' '}
                  {task.constraints.mess_level}/5
                </div>
              </td>
              <td>
                <div>{task.objective}</div>
                <div style={{ fontSize: '8.5pt', marginTop: 4 }}>
                  <strong>Win:</strong> {task.judging.win_condition}
                </div>
              </td>
              <td>
                {task.props.length === 0
                  ? 'None'
                  : task.props
                      .map((p) => `${p.item}${p.qty ? ` (×${p.qty})` : ''}`)
                      .join(', ')}
              </td>
              <td>
                <div>
                  <strong>Setup:</strong> {task.host_notes.setup_instructions}
                </div>
                {task.host_notes.common_loopholes && (
                  <div style={{ marginTop: 4 }}>
                    <strong>Loopholes:</strong> {task.host_notes.common_loopholes}
                  </div>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <p style={{ fontSize: '8pt', color: '#555', marginTop: 14 }}>
        Generated with TaskForge. An independent, non-commercial community tool for
        fans of Taskmaster. Not affiliated with, endorsed by, or connected to Avalon
        Television Ltd or Channel 4.
      </p>
    </div>
  );
};
