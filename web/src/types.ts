export type BudgetTier = 'free' | 'low' | 'medium' | 'high';

export type GroupFormat =
  | 'solo_simultaneous'
  | 'solo_sequential'
  | 'pairs'
  | 'teams'
  | 'live_stage';

export type ScoringType =
  | 'objective_time'
  | 'objective_measurement'
  | 'subjective'
  | 'pass_fail';

export type SourceType = 'show_inspired' | 'community_original' | 'classic_party';

export interface TaskProp {
  item: string;
  qty: number | null;
  essential: boolean;
  substitutes: string[];
}

export interface TaskRecord {
  id: string;
  title: string;
  source: {
    type: SourceType;
    origin: string;
    wiki_slug: string | null;
  };
  objective: string;
  constraints: {
    budget_tier: BudgetTier;
    estimated_cost_gbp: number;
    group_size: {
      min: number;
      max: number;
      format: GroupFormat;
    };
    duration_mins: number;
    prep_time_mins: number;
    mess_level: 1 | 2 | 3 | 4 | 5;
    setting: string[];
    requires_video: boolean;
  };
  props: TaskProp[];
  judging: {
    scoring_type: ScoringType;
    win_condition: string;
    tie_breaker_suitable: boolean;
  };
  host_notes: {
    setup_instructions: string;
    common_loopholes?: string;
    safety_warning?: string;
  };
  tags: string[];
}

export type BudgetFilter = 'any' | '0' | '5' | '20';
export type PropMatchMode = 'strict' | 'flex1' | 'flex2';

export interface FilterState {
  query: string;
  budget: BudgetFilter;
  players: number | null;
  formats: GroupFormat[];
  inventory: string[];
  propMode: PropMatchMode;
  indoorOnly: boolean;
  zeroMess: boolean;
  noVideo: boolean;
  tieBreakerOnly: boolean;
  excludePrize: boolean;
}

export interface EvaluatedTask {
  task: TaskRecord;
  missingEssentialProps: string[];
  matchedEssentialProps: string[];
}

export interface AggregatedProp {
  item: string;
  totalQty: number | null;
  taskTitles: string[];
  inInventory: boolean;
  essential: boolean;
  substitutes: string[];
}

export interface ScoreboardPlayer {
  id: string;
  name: string;
}

export interface ScoreboardState {
  players: ScoreboardPlayer[];
  /** scores[taskId][playerId] = points */
  scores: Record<string, Record<string, number>>;
}

export const COMMON_PROPS = [
  'stopwatch',
  'paper',
  'pen',
  'duct tape',
  'eggs',
  'blindfold',
  'water',
  'fruit',
  'balloons',
  'mug',
  'string',
  'playing cards',
];

export const FORMAT_LABELS: Record<GroupFormat, string> = {
  solo_simultaneous: 'Everyone at once',
  solo_sequential: '1-by-1',
  pairs: 'Pairs',
  teams: 'Teams',
  live_stage: 'Live / Crowd',
};

export const BUDGET_LABELS: Record<BudgetTier, string> = {
  free: '£0 Free',
  low: '£1–£5',
  medium: '£5–£20',
  high: '£20+',
};

export const SCORING_LABELS: Record<ScoringType, string> = {
  objective_time: 'Timed',
  objective_measurement: 'Measured',
  subjective: 'Judge Scored',
  pass_fail: 'Pass / Fail',
};
