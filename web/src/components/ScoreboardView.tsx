import React, { useMemo, useState } from 'react';
import { Plus, RotateCcw, Trash2, Trophy } from 'lucide-react';
import type { ScoreboardState, TaskRecord } from '../types';

interface ScoreboardViewProps {
  briefcaseTasks: TaskRecord[];
  state: ScoreboardState;
  onChange: (next: ScoreboardState) => void;
}

export const ScoreboardView: React.FC<ScoreboardViewProps> = ({
  briefcaseTasks,
  state,
  onChange,
}) => {
  const [newPlayerName, setNewPlayerName] = useState('');

  const rounds = useMemo(() => {
    if (briefcaseTasks.length > 0) {
      return briefcaseTasks.map((t, i) => ({
        id: t.id,
        label: `Round ${i + 1}: ${t.title}`,
      }));
    }
    return [
      { id: 'round-1', label: 'Round 1' },
      { id: 'round-2', label: 'Round 2' },
      { id: 'round-3', label: 'Round 3' },
      { id: 'round-4', label: 'Round 4' },
      { id: 'round-5', label: 'Round 5' },
    ];
  }, [briefcaseTasks]);

  const totals = useMemo(() => {
    return state.players
      .map((player) => {
        const total = rounds.reduce((sum, round) => {
          const val = state.scores[round.id]?.[player.id] ?? 0;
          return sum + val;
        }, 0);
        return { ...player, total };
      })
      .sort((a, b) => b.total - a.total);
  }, [state, rounds]);

  const topScore = totals.length > 0 ? totals[0].total : 0;

  const addPlayer = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPlayerName.trim();
    if (!trimmed) return;
    const id = `p-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    onChange({
      ...state,
      players: [...state.players, { id, name: trimmed }],
    });
    setNewPlayerName('');
  };

  const removePlayer = (playerId: string) => {
    onChange({
      ...state,
      players: state.players.filter((p) => p.id !== playerId),
    });
  };

  const setScore = (roundId: string, playerId: string, raw: string) => {
    const parsed = raw === '' ? 0 : Number.parseInt(raw, 10);
    const val = Number.isFinite(parsed) ? Math.max(0, Math.min(99, parsed)) : 0;
    onChange({
      ...state,
      scores: {
        ...state.scores,
        [roundId]: {
          ...(state.scores[roundId] ?? {}),
          [playerId]: val,
        },
      },
    });
  };

  const resetScores = () => {
    onChange({ ...state, scores: {} });
  };

  return (
    <div className="page-container no-print">
      <div className="page-header">
        <div>
          <h1 className="page-title">Live Scoreboard</h1>
          <p className="page-subtitle">
            Stored locally in your browser. Award 1–5 points per round for live
            event standings.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <form onSubmit={addPlayer} style={{ display: 'flex', gap: 6 }}>
            <input
              type="text"
              className="text-input"
              placeholder="Add player or team..."
              value={newPlayerName}
              onChange={(e) => setNewPlayerName(e.target.value)}
              style={{ width: 200, background: 'var(--bg-card)' }}
            />
            <button type="submit" className="btn btn-primary">
              <Plus size={14} /> Add
            </button>
          </form>
          {state.players.length > 0 && (
            <button type="button" className="btn" onClick={resetScores}>
              <RotateCcw size={14} /> Reset Points
            </button>
          )}
        </div>
      </div>

      {state.players.length === 0 ? (
        <div className="empty-state">
          <Trophy size={28} style={{ color: 'var(--ink-muted)', marginBottom: 8 }} />
          <h3>No players added yet</h3>
          <p>
            Add players or team names above to start tracking scores across your{' '}
            {briefcaseTasks.length > 0
              ? `${briefcaseTasks.length} Event Briefcase tasks`
              : 'game night rounds'}
            .
          </p>
        </div>
      ) : (
        <>
          <div className="standings-grid">
            {totals.map((p, idx) => (
              <div
                key={p.id}
                className={`standing-card ${
                  p.total === topScore && topScore > 0 ? 'leader' : ''
                }`}
              >
                <div className="standing-rank">#{idx + 1}</div>
                <div className="standing-name">{p.name}</div>
                <div className="standing-score">{p.total}</div>
                <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>points</div>
              </div>
            ))}
          </div>

          <div className="table-wrap">
            <table className="task-table">
              <thead>
                <tr>
                  <th>Round</th>
                  {state.players.map((p) => (
                    <th key={p.id} style={{ textAlign: 'center' }}>
                      <div
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                        }}
                      >
                        <span>{p.name}</span>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ padding: 2 }}
                          onClick={() => removePlayer(p.id)}
                          title={`Remove ${p.name}`}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rounds.map((round) => (
                  <tr key={round.id}>
                    <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                      {round.label}
                    </td>
                    {state.players.map((player) => {
                      const val = state.scores[round.id]?.[player.id] ?? 0;
                      return (
                        <td key={player.id} style={{ textAlign: 'center' }}>
                          <input
                            type="number"
                            min={0}
                            max={99}
                            className="score-input"
                            value={val === 0 ? '' : val}
                            placeholder="0"
                            onChange={(e) =>
                              setScore(round.id, player.id, e.target.value)
                            }
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};
