import React, { useEffect, useMemo, useState } from 'react';
import Fuse from 'fuse.js';
import { Briefcase, ExternalLink, Search, Trophy } from 'lucide-react';
import type { FilterState, ScoreboardState, TaskRecord } from './types';
import {
  buildGitHubIssueURL,
  filterTasks,
  parseFiltersFromURL,
  serializeFiltersToURL,
} from './utils/filterEngine';
import { WaxSeal } from './components/WaxSeal';
import { HomeView } from './components/HomeView';
import { FilterSidebar } from './components/FilterSidebar';
import { TaskBrowser } from './components/TaskBrowser';
import { TaskDetailDrawer } from './components/TaskDetailDrawer';
import { BriefcaseView } from './components/BriefcaseView';
import { PrintSheet } from './components/PrintSheet';
import { ScoreboardView } from './components/ScoreboardView';

const BRIEFCASE_STORAGE_KEY = 'taskforge.briefcase.v1';
const SCOREBOARD_STORAGE_KEY = 'taskforge.scoreboard.v1';

type TabId = 'home' | 'browse' | 'briefcase' | 'scoreboard';

function readStoredJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export const App: React.FC = () => {
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [tab, setTab] = useState<TabId>(() =>
    window.location.search.length > 1 ? 'browse' : 'home'
  );
  const [filters, setFilters] = useState<FilterState>(() =>
    parseFiltersFromURL(window.location.search)
  );
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [selectedTask, setSelectedTask] = useState<TaskRecord | null>(null);
  const [printMode, setPrintMode] = useState<'slips' | 'master'>('slips');

  const [briefcaseIds, setBriefcaseIds] = useState<string[]>(() =>
    readStoredJSON<string[]>(BRIEFCASE_STORAGE_KEY, [])
  );

  const [scoreboard, setScoreboard] = useState<ScoreboardState>(() =>
    readStoredJSON<ScoreboardState>(SCOREBOARD_STORAGE_KEY, {
      players: [],
      scores: {},
    })
  );

  useEffect(() => {
    fetch('./tasks.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<TaskRecord[]>;
      })
      .then((data) => {
        setTasks(data);
        setLoading(false);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Failed to load tasks.json');
        setLoading(false);
      });
  }, []);

  // Sync filters to URL query params without reloading
  useEffect(() => {
    const qs = serializeFiltersToURL(filters);
    const nextUrl = `${window.location.pathname}${qs}${window.location.hash}`;
    window.history.replaceState(null, '', nextUrl);
  }, [filters]);

  useEffect(() => {
    try {
      localStorage.setItem(BRIEFCASE_STORAGE_KEY, JSON.stringify(briefcaseIds));
    } catch {
      // ignore storage quota errors
    }
  }, [briefcaseIds]);

  useEffect(() => {
    try {
      localStorage.setItem(SCOREBOARD_STORAGE_KEY, JSON.stringify(scoreboard));
    } catch {
      // ignore storage quota errors
    }
  }, [scoreboard]);

  const fuse = useMemo(
    () =>
      new Fuse(tasks, {
        keys: [
          { name: 'title', weight: 0.4 },
          { name: 'objective', weight: 0.25 },
          { name: 'tags', weight: 0.15 },
          { name: 'props.item', weight: 0.15 },
          { name: 'source.origin', weight: 0.05 },
        ],
        threshold: 0.35,
        ignoreLocation: true,
      }),
    [tasks]
  );

  const filteredResults = useMemo(
    () => filterTasks(tasks, filters, fuse),
    [tasks, filters, fuse]
  );

  const taskById = useMemo(() => {
    const map = new Map<string, TaskRecord>();
    for (const t of tasks) map.set(t.id, t);
    return map;
  }, [tasks]);

  const briefcaseTasks = useMemo(
    () =>
      briefcaseIds
        .map((id) => taskById.get(id))
        .filter((t): t is TaskRecord => Boolean(t)),
    [briefcaseIds, taskById]
  );

  const toggleBriefcase = (taskId: string) => {
    setBriefcaseIds((prev) =>
      prev.includes(taskId)
        ? prev.filter((id) => id !== taskId)
        : [...prev, taskId]
    );
  };

  const handlePrint = (mode: 'slips' | 'master') => {
    setPrintMode(mode);
    requestAnimationFrame(() => {
      setTimeout(() => window.print(), 60);
    });
  };

  return (
    <div className="app-shell">
      <header className="top-header no-print">
        <button
          type="button"
          className="brand-lockup"
          onClick={() => setTab('home')}
        >
          <WaxSeal size={34} label="TF" />
          <div>
            <div className="brand-title">TaskForge</div>
            <div className="brand-subtitle">DIY Task Planner &amp; Brief Generator</div>
          </div>
        </button>

        <nav className="nav-tabs" aria-label="Primary">
          <button
            type="button"
            className={`nav-tab ${tab === 'browse' ? 'active' : ''}`}
            onClick={() => setTab('browse')}
          >
            <Search size={14} />
            <span>Task Index</span>
          </button>
          <button
            type="button"
            className={`nav-tab ${tab === 'briefcase' ? 'active' : ''}`}
            onClick={() => setTab('briefcase')}
          >
            <Briefcase size={14} />
            <span>Event Briefcase</span>
            {briefcaseTasks.length > 0 && (
              <span className="badge-count">{briefcaseTasks.length}</span>
            )}
          </button>
          <button
            type="button"
            className={`nav-tab ${tab === 'scoreboard' ? 'active' : ''}`}
            onClick={() => setTab('scoreboard')}
          >
            <Trophy size={14} />
            <span>Scoreboard</span>
          </button>
        </nav>

        <div className="header-actions">
          <a
            href={buildGitHubIssueURL()}
            target="_blank"
            rel="noreferrer"
            className="btn btn-sm"
          >
            <ExternalLink size={13} /> Suggest a Task
          </a>
        </div>
      </header>

      {loading ? (
        <div className="page-container no-print">
          <div className="empty-state">
            <h3>Loading task index...</h3>
          </div>
        </div>
      ) : error ? (
        <div className="page-container no-print">
          <div className="empty-state">
            <h3>Could not load tasks</h3>
            <p>{error}</p>
          </div>
        </div>
      ) : tab === 'home' ? (
        <HomeView
          totalTasks={tasks.length}
          onBrowseAll={() => setTab('browse')}
          onApplyPreset={(preset) => {
            setFilters((prev) => ({ ...prev, ...preset }));
            setTab('browse');
          }}
        />
      ) : tab === 'browse' ? (
        <div
          className={`workspace-grid no-print ${
            sidebarOpen ? '' : 'sidebar-collapsed'
          }`}
        >
          <FilterSidebar
            allTasks={tasks}
            fuse={fuse}
            filters={filters}
            onChange={setFilters}
          />
          <TaskBrowser
            results={filteredResults}
            totalCount={tasks.length}
            filters={filters}
            onFiltersChange={setFilters}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            sidebarOpen={sidebarOpen}
            onToggleSidebar={() => setSidebarOpen((v) => !v)}
            briefcaseIds={briefcaseIds}
            onToggleBriefcase={toggleBriefcase}
            onSelectTask={setSelectedTask}
          />
        </div>
      ) : tab === 'briefcase' ? (
        <BriefcaseView
          tasks={briefcaseTasks}
          inventory={filters.inventory}
          onReorder={setBriefcaseIds}
          onRemove={(id) =>
            setBriefcaseIds((prev) => prev.filter((item) => item !== id))
          }
          onClear={() => setBriefcaseIds([])}
          onInspect={setSelectedTask}
          onPrint={handlePrint}
          onGoBrowse={() => setTab('browse')}
        />
      ) : (
        <ScoreboardView
          briefcaseTasks={briefcaseTasks}
          state={scoreboard}
          onChange={setScoreboard}
        />
      )}

      <TaskDetailDrawer
        task={selectedTask}
        inBriefcase={selectedTask ? briefcaseIds.includes(selectedTask.id) : false}
        onClose={() => setSelectedTask(null)}
        onToggleBriefcase={toggleBriefcase}
      />

      <PrintSheet mode={printMode} tasks={briefcaseTasks} />

      <footer className="app-footer no-print">
        <span>
          An independent, non-commercial community tool for fans of Taskmaster. Not
          affiliated with, endorsed by, or connected to Avalon Television Ltd or
          Channel 4.
        </span>
        <a
          href="https://github.com/MaybeItsAdam/taskforge"
          target="_blank"
          rel="noreferrer"
        >
          Open Source on GitHub
        </a>
      </footer>
    </div>
  );
};
