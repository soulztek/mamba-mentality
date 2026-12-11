/*
 * Activity log + weekly goals. Everything stays in this browser's localStorage,
 * one key per player (suffix ::<playerId>). No accounts, no network.
 *
 *   mamba-activity-v1::<id>  { version, backfilled, days: { "2026-12-11": ["fundamentals", ...] } }
 *   mamba-goals-v1::<id>     { version, targets: { fundamentals: 1, ... } }   (0-7 days per week)
 *
 * Dates are LOCAL calendar days (YYYY-MM-DD), the same dayKey() the checklists
 * use. A week runs Monday to Sunday.
 */
import {
  CHECKLIST_KEY,
  DRIBBLING_CHECKLIST_KEY,
  SCORER_CHECKLIST_KEY,
  parseChecklist,
  taskIds,
} from "./checklist";
import { dribblingTaskIds } from "./dribbling";
import { DATA_KEY, dayKey } from "./model";
import { STRETCHING_CHECKLIST_KEY, stretchingTaskIds } from "./stretching";
import { isRealDate } from "./tracker";
import { scorerTaskIds } from "./workouts";

export const ACTIVITY_KEY = "mamba-activity-v1";
export const GOALS_KEY = "mamba-goals-v1";
export const MAX_TARGET = 7;

/** The four tabs that count toward the weekly goal. Assessments do not. */
export const GOAL_TABS = [
  "fundamentals",
  "scorer",
  "dribbling",
  "stretching",
] as const;
export type GoalTab = (typeof GOAL_TABS)[number];
export const GOAL_TAB_LABEL: Record<GoalTab, string> = {
  fundamentals: "Fundamentals",
  scorer: "45-Min Scorer",
  dribbling: "Dribbling",
  stretching: "Stretching",
};
export function isGoalTab(v: unknown): v is GoalTab {
  return (GOAL_TABS as readonly unknown[]).includes(v);
}
const keyFor = (base: string, playerId: string) => `${base}::${playerId}`;

/* ---------- local-date helpers ---------- */
/** "2026-12-11" -> a local Date at midnight. */
export function parseDay(date: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d);
}
export function addDays(date: string, n: number): string {
  const d = parseDay(date);
  d.setDate(d.getDate() + n);
  return dayKey(d);
}
/** The Monday of the week that contains `date`. */
export function weekStart(date: string): string {
  const d = parseDay(date);
  return addDays(date, -((d.getDay() + 6) % 7));
}
/** The seven local dates (Monday..Sunday) of the week that contains `date`. */
export function weekDates(date: string): string[] {
  const start = weekStart(date);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

/* ---------- activity days ---------- */
export type ActivityDays = Record<string, GoalTab[]>;
export type ActivityStore = {
  version: 1;
  /** True once old data has been copied in; the one-time backfill never runs twice. */
  backfilled: true;
  days: ActivityDays;
};
const orderTabs = (tabs: Iterable<GoalTab>): GoalTab[] => {
  const set = new Set(tabs);
  return GOAL_TABS.filter((t) => set.has(t));
};
/** Keeps only real dates and known tabs, in a stable order, and drops empty days. */
export function sanitizeDays(v: unknown): ActivityDays {
  const out: ActivityDays = {};
  if (!v || typeof v !== "object" || Array.isArray(v)) return out;
  for (const [date, tabs] of Object.entries(v as Record<string, unknown>)) {
    if (!isRealDate(date) || !Array.isArray(tabs)) continue;
    const clean = orderTabs(tabs.filter(isGoalTab));
    if (clean.length) out[date] = clean;
  }
  return out;
}
/** Returns a new map with `tab` added to (or removed from) `date`. */
export function withTab(
  days: ActivityDays,
  tab: GoalTab,
  date: string,
  done: boolean,
): ActivityDays {
  const current = days[date] ?? [];
  const has = current.includes(tab);
  if (done === has) return days;
  const next = { ...days };
  const tabs = done ? orderTabs([...current, tab]) : current.filter((t) => t !== tab);
  if (tabs.length) next[date] = tabs;
  else delete next[date];
  return next;
}
/** Union of two day maps (tabs from both). */
export function mergeDays(a: ActivityDays, b: ActivityDays): ActivityDays {
  const out: ActivityDays = { ...a };
  for (const [date, tabs] of Object.entries(b))
    out[date] = orderTabs([...(out[date] ?? []), ...tabs]);
  return out;
}
/** How many (date, tab) pairs `incoming` has that `have` doesn't. */
export function countNewDays(have: ActivityDays, incoming: ActivityDays): number {
  return Object.keys(incoming).filter((date) =>
    incoming[date].some((t) => !(have[date] ?? []).includes(t)),
  ).length;
}

/** Old data, read only: one-day checklists and the first single-player app's sessions. */
export function backfillDays(playerId: string): ActivityDays {
  let days: ActivityDays = {};
  const lists = [
    ["fundamentals", CHECKLIST_KEY, taskIds],
    ["scorer", SCORER_CHECKLIST_KEY, scorerTaskIds],
    ["dribbling", DRIBBLING_CHECKLIST_KEY, dribblingTaskIds],
    ["stretching", STRETCHING_CHECKLIST_KEY, stretchingTaskIds],
  ] as const;
  for (const [tab, base, ids] of lists) {
    try {
      const raw = localStorage.getItem(keyFor(base, playerId));
      if (!raw) continue;
      const list = parseChecklist(raw, ids);
      if (ids.some((id) => list.checks[id])) days = withTab(days, tab, list.date, true);
    } catch {
      /* unreadable old checklist: skip it */
    }
  }
  try {
    const raw = localStorage.getItem(keyFor(DATA_KEY, playerId));
    const old = raw ? JSON.parse(raw) : null;
    const sessions = [...(Array.isArray(old?.history) ? old.history : []), old?.current];
    for (const s of sessions) {
      if (!s || !isRealDate(s.date)) continue;
      const counts =
        s.counts && typeof s.counts === "object"
          ? (Object.values(s.counts) as unknown[])
          : [];
      const active =
        counts.some((n) => typeof n === "number" && n > 0) ||
        (Array.isArray(s.warmup) && s.warmup.some((x: unknown) => x === true)) ||
        s.finished === true;
      if (active) days = withTab(days, "fundamentals", s.date, true);
    }
  } catch {
    /* unreadable old data: skip it */
  }
  return days;
}

export type LoadedActivity = { days: ActivityDays; corrupt: boolean };
export function loadActivity(playerId: string): LoadedActivity {
  const key = keyFor(ACTIVITY_KEY, playerId);
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) {
      // First time for this player: copy over whatever dated data already exists.
      const days = backfillDays(playerId);
      saveActivity(playerId, days);
      return { days, corrupt: false };
    }
    try {
      const v = JSON.parse(raw);
      if (v && v.version === 1) return { days: sanitizeDays(v.days), corrupt: false };
    } catch {
      /* fall through */
    }
    // Keep a copy and never silently overwrite an unreadable log.
    localStorage.setItem(`${key}-unreadable`, raw);
    return { days: {}, corrupt: true };
  } catch {
    return { days: {}, corrupt: true };
  }
}
export function saveActivity(playerId: string, days: ActivityDays): boolean {
  const store: ActivityStore = { version: 1, backfilled: true, days: sanitizeDays(days) };
  try {
    localStorage.setItem(keyFor(ACTIVITY_KEY, playerId), JSON.stringify(store));
    return true;
  } catch {
    return false;
  }
}
/**
 * Called when a checklist changes. Adds the tab to the day when at least one
 * box is checked. Removes it only when `allowRemove` (the player unchecked
 * everything), so just opening a tab never erases an imported day.
 */
export function syncTabDay(
  playerId: string,
  tab: GoalTab,
  date: string,
  anyChecked: boolean,
  allowRemove = true,
): void {
  if (!anyChecked && !allowRemove) return;
  const { days, corrupt } = loadActivity(playerId);
  if (corrupt) return;
  const next = withTab(days, tab, date, anyChecked);
  if (next !== days) saveActivity(playerId, next);
}

/* ---------- weekly targets ---------- */
export type Targets = Record<GoalTab, number>;
export const DEFAULT_TARGETS: Targets = {
  fundamentals: 1,
  scorer: 1,
  dribbling: 1,
  stretching: 1,
};
export function clampTarget(n: unknown): number {
  const v = typeof n === "number" ? Math.round(n) : Number.NaN;
  return Number.isFinite(v) ? Math.min(MAX_TARGET, Math.max(0, v)) : 1;
}
export function sanitizeTargets(v: unknown): Targets {
  const src = v && typeof v === "object" ? (v as Record<string, unknown>) : {};
  return {
    fundamentals: clampTarget(src.fundamentals ?? 1),
    scorer: clampTarget(src.scorer ?? 1),
    dribbling: clampTarget(src.dribbling ?? 1),
    stretching: clampTarget(src.stretching ?? 1),
  };
}
export function loadTargets(playerId: string): Targets {
  try {
    const raw = localStorage.getItem(keyFor(GOALS_KEY, playerId));
    if (raw) {
      const v = JSON.parse(raw);
      if (v && v.version === 1) return sanitizeTargets(v.targets);
    }
  } catch {
    /* defaults */
  }
  return { ...DEFAULT_TARGETS };
}
export function saveTargets(playerId: string, targets: Targets): boolean {
  try {
    localStorage.setItem(
      keyFor(GOALS_KEY, playerId),
      JSON.stringify({ version: 1, targets: sanitizeTargets(targets) }),
    );
    return true;
  } catch {
    return false;
  }
}
/* ---------- weekly progress ---------- */
export type TabProgress = { tab: GoalTab; target: number; done: number; met: boolean };
export type WeekProgress = {
  start: string;
  end: string;
  /** Only the tabs that have a target above 0. */
  tabs: TabProgress[];
  /** Days this week with any workout-tab activity. */
  activeDays: number;
  totalTarget: number;
  totalDone: number;
  /** False when every target is 0 (no goal set). */
  hasGoal: boolean;
  hit: boolean;
};
export function weekProgress(
  days: ActivityDays,
  targets: Targets,
  anyDateInWeek: string,
): WeekProgress {
  const dates = weekDates(anyDateInWeek);
  const tabs: TabProgress[] = [];
  for (const tab of GOAL_TABS) {
    const target = targets[tab];
    if (target <= 0) continue;
    const done = dates.filter((d) => days[d]?.includes(tab)).length;
    tabs.push({ tab, target, done, met: done >= target });
  }
  const totalTarget = tabs.reduce((s, t) => s + t.target, 0);
  const totalDone = tabs.reduce((s, t) => s + Math.min(t.done, t.target), 0);
  return {
    start: dates[0],
    end: dates[6],
    tabs,
    activeDays: dates.filter((d) => days[d]?.length).length,
    totalTarget,
    totalDone,
    hasGoal: tabs.length > 0,
    hit: tabs.length > 0 && tabs.every((t) => t.met),
  };
}
/**
 * Weeks in a row with the goal hit. This week counts once it is hit; if it is
 * still in progress the streak simply carries from last week (never resets mid-week).
 */
export function weekStreak(
  days: ActivityDays,
  targets: Targets,
  today: string,
  maxWeeks = 104,
): number {
  let start = weekStart(today);
  let streak = 0;
  if (weekProgress(days, targets, start).hit) streak++;
  for (let i = 0; i < maxWeeks; i++) {
    start = addDays(start, -7);
    if (!weekProgress(days, targets, start).hit) break;
    streak++;
  }
  return streak;
}
