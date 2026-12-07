import React, { useMemo, useState } from 'react';
import type Fuse from 'fuse.js';
import { Minus, Plus, RotateCcw, X } from 'lucide-react';
import {
  COMMON_PROPS,
  FORMAT_LABELS,
  type BudgetFilter,
  type FilterState,
  type GroupFormat,
  type PropMatchMode,
  type TaskRecord,
} from '../types';
import { DEFAULT_FILTERS, filterTasks } from '../utils/filterEngine';

interface FilterSidebarProps {
  allTasks: TaskRecord[];
  fuse: Fuse<TaskRecord>;
  filters: FilterState;
  onChange: (next: FilterState) => void;
}

const BUDGET_OPTIONS: { value: BudgetFilter; label: string }[] = [
  { value: '0', label: '£0 Only' },
  { value: '5', label: 'Under £5' },
  { value: '20', label: 'Under £20' },
  { value: 'any', label: 'Any Budget' },
];

const FORMAT_LIST: GroupFormat[] = [
  'solo_simultaneous',
  'solo_sequential',
  'pairs',
  'teams',
  'live_stage',
];

export const FilterSidebar: React.FC<FilterSidebarProps> = ({
  allTasks,
  fuse,
  filters,
  onChange,
}) => {
  const [propInput, setPropInput] = useState('');

  // Pre-filter by text query once so live facet counts stay instant across 2,400+ tasks
  const queryPool = useMemo(() => {
    if (!filters.query.trim()) return allTasks;
    return fuse.search(filters.query.trim()).map((r) => r.item);
  }, [allTasks, fuse, filters.query]);

  const baseFiltersNoQuery = useMemo(
    () => ({ ...filters, query: '' }),
    [filters]
  );

  // Compute live facet counts relative to other active filters
  const budgetCounts = useMemo(() => {
    const counts: Record<BudgetFilter, number> = { '0': 0, '5': 0, '20': 0, any: 0 };
    for (const opt of BUDGET_OPTIONS) {
      counts[opt.value] = filterTasks(queryPool, {
        ...baseFiltersNoQuery,
        budget: opt.value,
      }).length;
    }
    return counts;
  }, [queryPool, baseFiltersNoQuery]);

  const formatCounts = useMemo(() => {
    const counts: Record<GroupFormat, number> = {
      solo_simultaneous: 0,
      solo_sequential: 0,
      pairs: 0,
      teams: 0,
      live_stage: 0,
    };
    for (const fmt of FORMAT_LIST) {
      counts[fmt] = filterTasks(queryPool, {
        ...baseFiltersNoQuery,
        formats: [fmt],
      }).length;
    }
    return counts;
  }, [queryPool, baseFiltersNoQuery]);

  const toggleCounts = useMemo(
    () => ({
      indoorOnly: filterTasks(queryPool, { ...baseFiltersNoQuery, indoorOnly: true })
        .length,
      zeroMess: filterTasks(queryPool, { ...baseFiltersNoQuery, zeroMess: true }).length,
      noVideo: filterTasks(queryPool, { ...baseFiltersNoQuery, noVideo: true }).length,
      tieBreakerOnly: filterTasks(queryPool, {
        ...baseFiltersNoQuery,
        tieBreakerOnly: true,
      }).length,
      excludePrize: filterTasks(queryPool, {
        ...baseFiltersNoQuery,
        excludePrize: true,
      }).length,
    }),
    [queryPool, baseFiltersNoQuery]
  );

  const toggleFormat = (fmt: GroupFormat) => {
    const exists = filters.formats.includes(fmt);
    const formats = exists
      ? filters.formats.filter((f) => f !== fmt)
      : [...filters.formats, fmt];
    onChange({ ...filters, formats });
  };

  const addProp = (raw: string) => {
    const token = raw.trim().toLowerCase();
    if (!token || filters.inventory.includes(token)) return;
    onChange({ ...filters, inventory: [...filters.inventory, token] });
  };

  const removeProp = (token: string) => {
    onChange({
      ...filters,
      inventory: filters.inventory.filter((p) => p !== token),
    });
  };

  const toggleCommonProp = (token: string) => {
    if (filters.inventory.includes(token)) {
      removeProp(token);
    } else {
      addProp(token);
    }
  };

  const handlePropSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    addProp(propInput);
    setPropInput('');
  };

  const adjustPlayers = (delta: number) => {
    const current = filters.players ?? 6;
    const next = Math.max(1, Math.min(60, current + delta));
    onChange({ ...filters, players: next });
  };

  const hasActiveFilters =
    filters.query !== '' ||
    filters.budget !== 'any' ||
    filters.players !== null ||
    filters.formats.length > 0 ||
    filters.inventory.length > 0 ||
    filters.indoorOnly ||
    filters.zeroMess ||
    filters.noVideo ||
    filters.tieBreakerOnly ||
    filters.excludePrize;

  return (
    <aside className="filter-sidebar no-print" aria-label="Task constraints">
      <div className="sidebar-header">
        <h2 className="sidebar-title">Constraints</h2>
        {hasActiveFilters && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => onChange(DEFAULT_FILTERS)}
          >
            <RotateCcw size={12} /> Reset
          </button>
        )}
      </div>

      {/* Budget */}
      <div className="filter-section">
        <div className="filter-label">
          <span>Budget</span>
        </div>
        <div className="pill-grid">
          {BUDGET_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              className={`filter-pill ${filters.budget === opt.value ? 'active' : ''}`}
              onClick={() => onChange({ ...filters, budget: opt.value })}
            >
              <span>{opt.label}</span>
              <span className="count-tag">{budgetCounts[opt.value]}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Group Size & Format */}
      <div className="filter-section">
        <div className="filter-label">
          <span>Group Size &amp; Format</span>
          {filters.players !== null && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ padding: '0 4px', fontSize: 11 }}
              onClick={() => onChange({ ...filters, players: null })}
            >
              Any size
            </button>
          )}
        </div>
        <div className="stepper-row">
          <button
            type="button"
            className="btn btn-sm"
            aria-label="Decrease players"
            onClick={() => adjustPlayers(-1)}
          >
            <Minus size={13} />
          </button>
          <input
            type="number"
            min={1}
            max={100}
            placeholder="Any"
            className="stepper-input"
            value={filters.players ?? ''}
            onChange={(e) => {
              const v = e.target.value;
              if (v === '') {
                onChange({ ...filters, players: null });
              } else {
                const n = Number.parseInt(v, 10);
                if (Number.isFinite(n) && n >= 1) {
                  onChange({ ...filters, players: n });
                }
              }
            }}
          />
          <button
            type="button"
            className="btn btn-sm"
            aria-label="Increase players"
            onClick={() => adjustPlayers(1)}
          >
            <Plus size={13} />
          </button>
          <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>players</span>
        </div>

        <div className="check-list">
          {FORMAT_LIST.map((fmt) => (
            <label key={fmt} className="check-item">
              <span className="check-item-left">
                <input
                  type="checkbox"
                  checked={filters.formats.includes(fmt)}
                  onChange={() => toggleFormat(fmt)}
                />
                <span>{FORMAT_LABELS[fmt]}</span>
              </span>
              <span className="count-tag">{formatCounts[fmt]}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Prop Inventory Matcher */}
      <div className="filter-section">
        <div className="filter-label">
          <span>What&apos;s in your cupboard?</span>
          {filters.inventory.length > 0 && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ padding: '0 4px', fontSize: 11 }}
              onClick={() => onChange({ ...filters, inventory: [] })}
            >
              Clear ({filters.inventory.length})
            </button>
          )}
        </div>

        <form onSubmit={handlePropSubmit} className="prop-input-row">
          <input
            type="text"
            className="text-input"
            placeholder="Add prop (e.g. eggs, string)..."
            value={propInput}
            onChange={(e) => setPropInput(e.target.value)}
          />
          <button type="submit" className="btn btn-sm">
            Add
          </button>
        </form>

        {filters.inventory.some((p) => !COMMON_PROPS.includes(p)) && (
          <div className="chip-wrap" style={{ marginBottom: 8 }}>
            {filters.inventory
              .filter((p) => !COMMON_PROPS.includes(p))
              .map((prop) => (
                <button
                  key={prop}
                  type="button"
                  className="prop-chip selected"
                  onClick={() => removeProp(prop)}
                >
                  {prop} <X size={11} />
                </button>
              ))}
          </div>
        )}

        <div className="chip-wrap">
          {COMMON_PROPS.map((prop) => {
            const selected = filters.inventory.includes(prop);
            return (
              <button
                key={prop}
                type="button"
                className={`prop-chip ${selected ? 'selected' : ''}`}
                onClick={() => toggleCommonProp(prop)}
              >
                {selected ? '✓ ' : '+ '}
                {prop}
              </button>
            );
          })}
        </div>

        {filters.inventory.length > 0 && (
          <>
            <div className="mode-toggle" role="group" aria-label="Prop match strictness">
              {(
                [
                  { id: 'strict', label: 'Strict (0)' },
                  { id: 'flex1', label: '+1 item' },
                  { id: 'flex2', label: '+2 items' },
                ] as { id: PropMatchMode; label: string }[]
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`mode-btn ${filters.propMode === m.id ? 'active' : ''}`}
                  onClick={() => onChange({ ...filters, propMode: m.id })}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <p style={{ fontSize: 11, color: 'var(--ink-muted)', margin: '6px 0 0' }}>
              {filters.propMode === 'strict'
                ? 'Showing only tasks where you have 100% of essential props.'
                : `Allowing up to ${filters.propMode === 'flex1' ? 1 : 2} missing essential prop(s).`}
            </p>
          </>
        )}
      </div>

      {/* Practicality Toggles */}
      <div className="filter-section">
        <div className="filter-label">
          <span>Practicality</span>
        </div>
        <div className="check-list">
          <label className="check-item">
            <span className="check-item-left">
              <input
                type="checkbox"
                checked={filters.indoorOnly}
                onChange={(e) => onChange({ ...filters, indoorOnly: e.target.checked })}
              />
              <span>Indoor Only</span>
            </span>
            <span className="count-tag">{toggleCounts.indoorOnly}</span>
          </label>
          <label className="check-item">
            <span className="check-item-left">
              <input
                type="checkbox"
                checked={filters.zeroMess}
                onChange={(e) => onChange({ ...filters, zeroMess: e.target.checked })}
              />
              <span>Zero / Low Mess (1–2)</span>
            </span>
            <span className="count-tag">{toggleCounts.zeroMess}</span>
          </label>
          <label className="check-item">
            <span className="check-item-left">
              <input
                type="checkbox"
                checked={filters.noVideo}
                onChange={(e) => onChange({ ...filters, noVideo: e.target.checked })}
              />
              <span>No Video Needed</span>
            </span>
            <span className="count-tag">{toggleCounts.noVideo}</span>
          </label>
          <label className="check-item">
            <span className="check-item-left">
              <input
                type="checkbox"
                checked={filters.tieBreakerOnly}
                onChange={(e) =>
                  onChange({ ...filters, tieBreakerOnly: e.target.checked })
                }
              />
              <span>Good Tie-Breaker</span>
            </span>
            <span className="count-tag">{toggleCounts.tieBreakerOnly}</span>
          </label>
          <label className="check-item">
            <span className="check-item-left">
              <input
                type="checkbox"
                checked={filters.excludePrize}
                onChange={(e) =>
                  onChange({ ...filters, excludePrize: e.target.checked })
                }
              />
              <span>Exclude Prize Tasks</span>
            </span>
            <span className="count-tag">{toggleCounts.excludePrize}</span>
          </label>
        </div>
      </div>
    </aside>
  );
};
