# TaskForge

A zero-latency, constraint-driven DIY task planner and printable brief generator for hosts running Taskmaster-inspired games, house parties, and society socials.

Unlike encyclopedic fan wikis that index broadcast trivia, TaskForge treats every task as a playable game module indexed by budget, prop inventory, group size, mess level, and logistical constraints.

## Features

- **Constraint Filter Bar ("Reverse-Lookup Engine")**: Instant client-side faceted filtering by budget tier (`£0`, `Under £5`, `Under £20`, `Any`), exact group size & format (`Solo`, `Pairs`, `Teams`, `Live Stage`), prop inventory matcher (**Strict** "Only what I have" vs **Flexible** "+1 / +2 missing items"), practicality toggles (Indoor Only, Zero Mess, No Video Needed, Tie-Breaker), and fuzzy text search with URL query-parameter sync.
- **Task Browser & Detail Drawer**: Switch between Card Grid and Compact Table views. Inspect full read-aloud wording alongside a collapsible **Host Eyes Only** section (setup notes, loophole rulings, safety warnings, judging advice).
- **Event Briefcase (Session Builder)**: Assemble a complete game night in `localStorage`, reorder tasks into a pacing arc, and auto-generate a deduplicated **Master Prop & Shopping List** split into *Already in Your Inventory* vs *Need to Buy / Gather* with estimated cost.
- **Printable Task Brief Generator**: Zero-server `@media print` export with **Fold-and-Seal Mode** (half-page slips with crop marks and a custom crimson wax seal on the outside flap) and a single-page **Host Master Sheet**.
- **Live Scoreboard Companion**: Optional full-screen `localStorage` scoreboard for awarding 1–5 points per task and tracking live standings.
- **Git-Backed Community Content**: Tasks live in `data/tasks/*.json` (or YAML-frontmatter Markdown) and compile to a static `web/public/tasks.json` bundle via `scripts/build-index.py`.

## Project Structure

```text
taskforge/
├── data/
│   └── tasks/           # Curated playable task definitions (*.json)
├── scripts/
│   └── build-index.py   # Schema validator + static tasks.json bundle compiler
└── web/                 # Vite + React + TypeScript static frontend
    ├── public/
    │   └── tasks.json   # Compiled static task index
    └── src/
```

## Quick Start

### 1. Validate & Compile the Task Index

```bash
python3 scripts/build-index.py
```

### 2. Run the Frontend Locally

```bash
cd web
npm install
npm run dev
```

### 3. Build Static Bundle

```bash
cd web
npm run build
```

## Contributing a Task

Add a new JSON file in `data/tasks/` following the schema validated by `scripts/build-index.py`, or use the **Suggest a Task** button in the app to open a pre-filled GitHub Issue.

## Disclaimer

An independent, non-commercial community tool for fans of Taskmaster. Not affiliated with, endorsed by, or connected to Avalon Television Ltd or Channel 4.
