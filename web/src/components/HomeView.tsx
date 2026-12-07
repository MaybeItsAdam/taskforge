import React from 'react';
import {
  ArrowRight,
  Briefcase,
  Printer,
  SlidersHorizontal,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';
import type { FilterState } from '../types';
import { DEFAULT_FILTERS } from '../utils/filterEngine';
import { WaxSeal } from './WaxSeal';

interface HomeViewProps {
  totalTasks: number;
  onBrowseAll: () => void;
  onApplyPreset: (preset: Partial<FilterState>) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  totalTasks,
  onBrowseAll,
  onApplyPreset,
}) => {
  return (
    <main className="landing-page no-print">
      {/* Hero */}
      <section className="hero-section">
        <div className="hero-seal-row">
          <WaxSeal size={52} label="TF" />
          <span className="hero-eyebrow">
            {totalTasks.toLocaleString()} playable tasks · Free &amp; open source
          </span>
        </div>

        <h1 className="hero-headline">
          Plan an unforgettable DIY task night in minutes.
        </h1>

        <p className="hero-lead">
          Filter thousands of Taskmaster-inspired tasks by your exact budget,
          group size, and what&apos;s already in your cupboard — then print
          fold-and-seal task slips and run the live scoreboard.
        </p>

        <div className="hero-actions">
          <button
            type="button"
            className="btn btn-primary btn-lg"
            onClick={onBrowseAll}
          >
            Browse Task Index <ArrowRight size={16} />
          </button>
          <button
            type="button"
            className="btn btn-lg"
            onClick={() =>
              onApplyPreset({
                ...DEFAULT_FILTERS,
                budget: '0',
                players: 6,
                indoorOnly: true,
                zeroMess: true,
                excludePrize: true,
              })
            }
          >
            Quick-Start: £0 House Party
          </button>
        </div>
      </section>

      {/* Quick-start Presets */}
      <section className="landing-section">
        <div className="section-kicker">Start from a scenario</div>
        <div className="preset-grid">
          <button
            type="button"
            className="preset-card"
            onClick={() =>
              onApplyPreset({
                ...DEFAULT_FILTERS,
                budget: '0',
                players: 6,
                indoorOnly: true,
                zeroMess: true,
                excludePrize: true,
              })
            }
          >
            <div className="preset-icon">
              <Sparkles size={18} />
            </div>
            <h3>Flatshare House Party</h3>
            <p>
              Zero-budget, indoor, low-mess tasks for 4–8 friends using everyday
              household items.
            </p>
            <span className="preset-meta">£0 · 6 players · Indoor · Low mess →</span>
          </button>

          <button
            type="button"
            className="preset-card"
            onClick={() =>
              onApplyPreset({
                ...DEFAULT_FILTERS,
                players: 20,
                formats: ['teams', 'live_stage'],
                noVideo: true,
                excludePrize: true,
              })
            }
          >
            <div className="preset-icon">
              <Users size={18} />
            </div>
            <h3>Society &amp; Hall Social</h3>
            <p>
              Scalable team and live-stage tasks for 15–40 people with clear
              judging and fast turnover.
            </p>
            <span className="preset-meta">20 players · Teams &amp; Live · No video →</span>
          </button>

          <button
            type="button"
            className="preset-card"
            onClick={() =>
              onApplyPreset({
                ...DEFAULT_FILTERS,
                tieBreakerOnly: true,
                zeroMess: true,
                excludePrize: true,
              })
            }
          >
            <div className="preset-icon">
              <Zap size={18} />
            </div>
            <h3>Rapid Tie-Breakers</h3>
            <p>
              Short, punchy 1–5 minute deciders when scores are level at the end
              of the night.
            </p>
            <span className="preset-meta">Tie-breakers · Low mess · Instant →</span>
          </button>
        </div>
      </section>

      {/* How it works */}
      <section className="landing-section">
        <div className="section-kicker">How it works</div>
        <div className="steps-grid">
          <div className="step-card">
            <div className="step-num">01</div>
            <SlidersHorizontal size={18} className="step-icon" />
            <h3>Reverse-lookup by constraints</h3>
            <p>
              Set your budget, player count, and cupboard props. Toggle strict
              matching or allow +1 missing item.
            </p>
          </div>
          <div className="step-card">
            <div className="step-num">02</div>
            <Briefcase size={18} className="step-icon" />
            <h3>Pack your Event Briefcase</h3>
            <p>
              Arrange your run order and auto-generate a single deduplicated
              prop &amp; shopping checklist.
            </p>
          </div>
          <div className="step-card">
            <div className="step-num">03</div>
            <Printer size={18} className="step-icon" />
            <h3>Print briefs &amp; keep score</h3>
            <p>
              Export fold-and-seal A5 task slips with a wax seal flap, a Host
              Master Sheet, and run the live scoreboard.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
};
