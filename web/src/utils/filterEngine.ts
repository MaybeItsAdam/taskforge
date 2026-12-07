import Fuse from 'fuse.js';
import type {
  AggregatedProp,
  BudgetFilter,
  EvaluatedTask,
  FilterState,
  GroupFormat,
  PropMatchMode,
  TaskProp,
  TaskRecord,
} from '../types';

export const DEFAULT_FILTERS: FilterState = {
  query: '',
  budget: 'any',
  players: null,
  formats: [],
  inventory: [],
  propMode: 'flex1',
  indoorOnly: false,
  zeroMess: false,
  noVideo: false,
  tieBreakerOnly: false,
  excludePrize: false,
};

function normalizeToken(s: string): string {
  return s.trim().toLowerCase();
}

export function propMatchesInventory(prop: TaskProp, inventorySet: Set<string>): boolean {
  const item = normalizeToken(prop.item);
  if (inventorySet.has(item)) return true;
  for (const inv of inventorySet) {
    if (item.includes(inv) || inv.includes(item)) return true;
  }
  for (const sub of prop.substitutes) {
    const subNorm = normalizeToken(sub);
    if (inventorySet.has(subNorm)) return true;
    for (const inv of inventorySet) {
      if (subNorm.includes(inv) || inv.includes(subNorm)) return true;
    }
  }
  return false;
}

export function matchesBudget(task: TaskRecord, budget: BudgetFilter): boolean {
  const cost = task.constraints.estimated_cost_gbp;
  if (budget === '0') return cost === 0;
  if (budget === '5') return cost <= 5;
  if (budget === '20') return cost <= 20;
  return true;
}

export function evaluateTaskProps(
  task: TaskRecord,
  inventory: string[]
): { missingEssentialProps: string[]; matchedEssentialProps: string[] } {
  if (inventory.length === 0) {
    return { missingEssentialProps: [], matchedEssentialProps: [] };
  }
  const inventorySet = new Set(inventory.map(normalizeToken).filter(Boolean));
  const missingEssentialProps: string[] = [];
  const matchedEssentialProps: string[] = [];

  for (const prop of task.props) {
    if (!prop.essential) continue;
    if (propMatchesInventory(prop, inventorySet)) {
      matchedEssentialProps.push(prop.item);
    } else {
      missingEssentialProps.push(prop.item);
    }
  }
  return { missingEssentialProps, matchedEssentialProps };
}

export function filterTasks(
  tasks: TaskRecord[],
  filters: FilterState,
  fuse?: Fuse<TaskRecord>
): EvaluatedTask[] {
  let pool = tasks;

  if (filters.query.trim()) {
    const engine =
      fuse ??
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
      });
    pool = engine.search(filters.query.trim()).map((r) => r.item);
  }

  const maxMissing =
    filters.propMode === 'strict' ? 0 : filters.propMode === 'flex1' ? 1 : 2;

  const evaluated: EvaluatedTask[] = [];

  for (const task of pool) {
    if (!matchesBudget(task, filters.budget)) continue;

    if (filters.players !== null) {
      const { min, max } = task.constraints.group_size;
      if (filters.players < min || filters.players > max) continue;
    }

    if (
      filters.formats.length > 0 &&
      !filters.formats.includes(task.constraints.group_size.format)
    ) {
      continue;
    }

    if (filters.indoorOnly && !task.constraints.setting.includes('indoor')) {
      continue;
    }

    if (filters.zeroMess && task.constraints.mess_level > 2) {
      continue;
    }

    if (filters.noVideo && task.constraints.requires_video) {
      continue;
    }

    if (filters.tieBreakerOnly && !task.judging.tie_breaker_suitable) {
      continue;
    }

    if (filters.excludePrize && task.tags.includes('prize')) {
      continue;
    }

    const { missingEssentialProps, matchedEssentialProps } = evaluateTaskProps(
      task,
      filters.inventory
    );

    if (filters.inventory.length > 0 && missingEssentialProps.length > maxMissing) {
      continue;
    }

    evaluated.push({
      task,
      missingEssentialProps,
      matchedEssentialProps,
    });
  }

  // When inventory filtering is active, sort exact matches before +1/+2 missing
  if (filters.inventory.length > 0 && !filters.query.trim()) {
    evaluated.sort(
      (a, b) => a.missingEssentialProps.length - b.missingEssentialProps.length
    );
  }

  return evaluated;
}

export function parseFiltersFromURL(search: string): FilterState {
  const params = new URLSearchParams(search);
  const budgetRaw = params.get('budget');
  const budget: BudgetFilter =
    budgetRaw === '0' || budgetRaw === '5' || budgetRaw === '20' ? budgetRaw : 'any';

  const playersRaw = params.get('players');
  const parsedPlayers = playersRaw ? Number.parseInt(playersRaw, 10) : NaN;
  const players =
    Number.isFinite(parsedPlayers) && parsedPlayers >= 1 ? parsedPlayers : null;

  const formatsRaw = params.get('formats');
  const validFormats: GroupFormat[] = [
    'solo_simultaneous',
    'solo_sequential',
    'pairs',
    'teams',
    'live_stage',
  ];
  const formats = formatsRaw
    ? (formatsRaw
        .split(',')
        .filter((f): f is GroupFormat =>
          validFormats.includes(f as GroupFormat)
        ) as GroupFormat[])
    : [];

  const propsRaw = params.get('props');
  const inventory = propsRaw
    ? propsRaw
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean)
    : [];

  const propModeRaw = params.get('propMode');
  const propMode: PropMatchMode =
    propModeRaw === 'strict' || propModeRaw === 'flex1' || propModeRaw === 'flex2'
      ? propModeRaw
      : 'flex1';

  return {
    query: params.get('q') ?? '',
    budget,
    players,
    formats,
    inventory,
    propMode,
    indoorOnly: params.get('indoor') === '1',
    zeroMess: params.get('nomess') === '1',
    noVideo: params.get('novideo') === '1',
    tieBreakerOnly: params.get('tiebreaker') === '1',
    excludePrize: params.get('noprize') === '1',
  };
}

export function serializeFiltersToURL(filters: FilterState): string {
  const params = new URLSearchParams();
  if (filters.query.trim()) params.set('q', filters.query.trim());
  if (filters.budget !== 'any') params.set('budget', filters.budget);
  if (filters.players !== null) params.set('players', String(filters.players));
  if (filters.formats.length > 0) params.set('formats', filters.formats.join(','));
  if (filters.inventory.length > 0) {
    params.set('props', filters.inventory.join(','));
    if (filters.propMode !== 'flex1') params.set('propMode', filters.propMode);
  }
  if (filters.indoorOnly) params.set('indoor', '1');
  if (filters.zeroMess) params.set('nomess', '1');
  if (filters.noVideo) params.set('novideo', '1');
  if (filters.tieBreakerOnly) params.set('tiebreaker', '1');
  if (filters.excludePrize) params.set('noprize', '1');

  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export function aggregateBriefcaseProps(
  tasks: TaskRecord[],
  inventory: string[]
): AggregatedProp[] {
  const inventorySet = new Set(inventory.map(normalizeToken).filter(Boolean));
  const byKey = new Map<string, AggregatedProp>();

  for (const task of tasks) {
    for (const prop of task.props) {
      const key = normalizeToken(prop.item);
      const existing = byKey.get(key);
      const inInventory = propMatchesInventory(prop, inventorySet);

      if (!existing) {
        byKey.set(key, {
          item: prop.item,
          totalQty: prop.qty,
          taskTitles: [task.title],
          inInventory,
          essential: prop.essential,
          substitutes: [...prop.substitutes],
        });
      } else {
        if (prop.qty !== null) {
          existing.totalQty =
            existing.totalQty === null
              ? prop.qty
              : Math.max(existing.totalQty, prop.qty);
        }
        if (!existing.taskTitles.includes(task.title)) {
          existing.taskTitles.push(task.title);
        }
        existing.essential = existing.essential || prop.essential;
        existing.inInventory = existing.inInventory || inInventory;
        for (const sub of prop.substitutes) {
          if (!existing.substitutes.includes(sub)) {
            existing.substitutes.push(sub);
          }
        }
      }
    }
  }

  return Array.from(byKey.values()).sort((a, b) => {
    if (a.essential !== b.essential) return a.essential ? -1 : 1;
    return a.item.localeCompare(b.item);
  });
}

export function buildGitHubIssueURL(task?: TaskRecord): string {
  const repo = 'https://github.com/MaybeItsAdam/taskforge/issues/new';
  const params = new URLSearchParams();

  if (task) {
    params.set('title', `[Task Edit] ${task.title} (${task.id})`);
    params.set(
      'body',
      [
        `### Task ID: \`${task.id}\``,
        '',
        '**Suggested Change (props, budget, loopholes, or wording):**',
        '',
        '',
        '---',
        `Current objective: ${task.objective}`,
      ].join('\n')
    );
  } else {
    params.set('title', '[New Task] ');
    params.set(
      'body',
      [
        '### Task Title',
        '',
        '### Objective (Read-Aloud Wording)',
        '',
        '### Constraints',
        '- **Budget Tier**: free / low (£1–£5) / medium (£5–£20) / high (£20+)',
        '- **Group Size**: min – max (solo / pairs / teams / live)',
        '- **Duration (mins)**: ',
        '- **Mess Level (1–5)**: ',
        '- **Setting**: indoor / outdoor / hall',
        '',
        '### Essential Props',
        '- ',
        '',
        '### Host Notes & Loopholes',
        '- ',
      ].join('\n')
    );
  }

  return `${repo}?${params.toString()}`;
}
