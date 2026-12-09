import { dayKey } from "./model";

export const TRACKER_KEY = "jayce-champion-tracker-v1";

export const spots = [
  { id: "leftCorner3", label: "Left corner 3" },
  { id: "rightCorner3", label: "Right corner 3" },
  { id: "freeThrow", label: "Free throw line" },
  { id: "leftElbow", label: "Left elbow" },
  { id: "rightElbow", label: "Right elbow" },
  { id: "topKey", label: "Top of the key" },
  { id: "leftMidCorner", label: "Left mid-range corner" },
  { id: "rightMidCorner", label: "Right mid-range corner" },
  { id: "layupRight", label: "Layup — right side" },
  { id: "layupLeft", label: "Layup — left side" },
  { id: "floater", label: "Middle floater" },
] as const;
export type SpotId = (typeof spots)[number]["id"];
export const spotIds: SpotId[] = spots.map((s) => s.id);

export const sprints = [
  { id: "fullCourt", label: "Full court sprint" },
  { id: "suicide", label: "Suicide sprint" },
] as const;
export type SprintId = (typeof sprints)[number]["id"];
export const sprintIds: SprintId[] = sprints.map((s) => s.id);

export const MAX_SHOTS = 10;
export const MAX_SECONDS = 999;

export type TrackerEntry = {
  id: string;
  date: string; // local YYYY-MM-DD
  shots: Partial<Record<SpotId, number>>;
  sprints: Partial<Record<SprintId, number>>;
  savedAt: number;
};
export type TrackerStore = { version: 1; entries: TrackerEntry[] };

/* ---------- validation ---------- */
export function isRealDate(date: unknown): date is string {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date))
    return false;
  const [y, m, d] = date.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return (
    dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d
  );
}
/** Typed text -> whole number text clamped to 0–10 ("" when empty). */
export function clampShotText(raw: string): string {
  const digits = raw.split(".")[0].replace(/\D/g, "");
  if (!digits) return "";
  return String(Math.min(MAX_SHOTS, Number(digits.slice(0, 4))));
}
export function clampShots(n: number): number {
  return Math.min(MAX_SHOTS, Math.max(0, Math.round(n)));
}
/** Typed text -> digits with at most one dot and two decimals. */
export function cleanSecondsText(raw: string): string {
  const cleaned = raw.replace(/[^\d.]/g, "");
  const dot = cleaned.indexOf(".");
  if (dot === -1) return cleaned.slice(0, 3);
  return (
    cleaned.slice(0, dot).slice(0, 3) +
    "." +
    cleaned
      .slice(dot + 1)
      .replace(/\./g, "")
      .slice(0, 2)
  );
}
/** Returns seconds (2 decimals) or null when empty; throws Error for invalid. */
export function parseSeconds(raw: string): number | null {
  const t = raw.trim();
  if (t === "") return null;
  const n = Number(t);
  if (!Number.isFinite(n) || n <= 0 || n > MAX_SECONDS)
    throw new Error("invalid seconds");
  return Math.round(n * 100) / 100;
}
export function isEmptyEntry(e: Pick<TrackerEntry, "shots" | "sprints">) {
  return (
    Object.keys(e.shots).length === 0 && Object.keys(e.sprints).length === 0
  );
}

/* ---------- storage ---------- */
export function sanitizeEntry(v: any): TrackerEntry | null {
  if (!v || typeof v.id !== "string" || !isRealDate(v.date)) return null;
  const shots: TrackerEntry["shots"] = {};
  for (const id of spotIds) {
    const n = v.shots?.[id];
    if (
      typeof n === "number" &&
      Number.isInteger(n) &&
      n >= 0 &&
      n <= MAX_SHOTS
    )
      shots[id] = n;
  }
  const sp: TrackerEntry["sprints"] = {};
  for (const id of sprintIds) {
    const n = v.sprints?.[id];
    if (
      typeof n === "number" &&
      Number.isFinite(n) &&
      n > 0 &&
      n <= MAX_SECONDS
    )
      sp[id] = n;
  }
  const entry = {
    id: v.id,
    date: v.date,
    shots,
    sprints: sp,
    savedAt: typeof v.savedAt === "number" ? v.savedAt : 0,
  };
  return isEmptyEntry(entry) ? null : entry;
}
export function parseTracker(raw: string): TrackerStore {
  const v = JSON.parse(raw);
  if (!v || v.version !== 1 || !Array.isArray(v.entries))
    throw Error("Unreadable tracker");
  const seen = new Set<string>();
  const entries: TrackerEntry[] = [];
  for (const item of v.entries) {
    const e = sanitizeEntry(item);
    if (e && !seen.has(e.id)) {
      seen.add(e.id);
      entries.push(e);
    }
  }
  return { version: 1, entries };
}
export function loadTracker(key: string = TRACKER_KEY): {
  entries: TrackerEntry[];
  corrupt: boolean;
} {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return { entries: [], corrupt: false };
    return { entries: parseTracker(raw).entries, corrupt: false };
  } catch {
    return { entries: [], corrupt: true };
  }
}
export function saveTracker(
  entries: TrackerEntry[],
  key: string = TRACKER_KEY,
): boolean {
  try {
    const store: TrackerStore = { version: 1, entries };
    localStorage.setItem(key, JSON.stringify(store));
    return true;
  } catch {
    return false;
  }
}
export function newEntryId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/* ---------- math ---------- */
export function sortEntries(entries: TrackerEntry[]): TrackerEntry[] {
  return [...entries].sort(
    (a, b) => b.date.localeCompare(a.date) || b.savedAt - a.savedAt,
  );
}
export type Totals = {
  made: number;
  attempted: number;
  spots: number;
  pct: number;
};
export function totals(e: Pick<TrackerEntry, "shots">): Totals {
  const logged = Object.values(e.shots) as number[];
  const made = logged.reduce((a, b) => a + b, 0);
  const attempted = logged.length * MAX_SHOTS;
  return {
    made,
    attempted,
    spots: logged.length,
    pct: attempted ? Math.round((made / attempted) * 100) : 0,
  };
}
export function formatSeconds(n: number): string {
  return `${+n.toFixed(2)}s`;
}
export function formatDate(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
export function formatShortDate(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export type Bests = {
  sessions: number;
  bestDay: {
    pct: number;
    made: number;
    attempted: number;
    date: string;
  } | null;
  bestSpot: { id: SpotId; made: number; date: string } | null;
  fullCourt: { seconds: number; date: string } | null;
  suicide: { seconds: number; date: string } | null;
};
/** Best day needs at least 3 spots logged, so a lucky single spot doesn't win. */
export const MIN_SPOTS_FOR_BEST_DAY = 3;
export function personalBests(entries: TrackerEntry[]): Bests {
  const bests: Bests = {
    sessions: entries.length,
    bestDay: null,
    bestSpot: null,
    fullCourt: null,
    suicide: null,
  };
  for (const e of sortEntries(entries)) {
    const t = totals(e);
    if (
      t.spots >= MIN_SPOTS_FOR_BEST_DAY &&
      (!bests.bestDay || t.pct > bests.bestDay.pct)
    )
      bests.bestDay = {
        pct: t.pct,
        made: t.made,
        attempted: t.attempted,
        date: e.date,
      };
    for (const id of spotIds) {
      const n = e.shots[id];
      if (n !== undefined && (!bests.bestSpot || n > bests.bestSpot.made))
        bests.bestSpot = { id, made: n, date: e.date };
    }
    for (const id of sprintIds) {
      const n = e.sprints[id];
      const cur = bests[id];
      if (n !== undefined && (!cur || n < cur.seconds))
        bests[id] = { seconds: n, date: e.date };
    }
  }
  return bests;
}

/* ---------- stopwatch (elapsed math from a monotonic clock) ---------- */
export type Stopwatch = { startedAt: number | null; accumulated: number };
export const stopwatchZero: Stopwatch = { startedAt: null, accumulated: 0 };
export function swStart(s: Stopwatch, now: number): Stopwatch {
  return s.startedAt === null ? { ...s, startedAt: now } : s;
}
export function swElapsed(s: Stopwatch, now: number): number {
  return (
    s.accumulated + (s.startedAt === null ? 0 : Math.max(0, now - s.startedAt))
  );
}
export function swStop(s: Stopwatch, now: number): Stopwatch {
  return { startedAt: null, accumulated: swElapsed(s, now) };
}
/** Milliseconds -> seconds rounded to one decimal, e.g. 12437 -> 12.4 */
export function msToSeconds(ms: number): number {
  return Math.round(ms / 100) / 10;
}
export function formatStopwatch(ms: number): string {
  return msToSeconds(ms).toFixed(1);
}

/* ---------- calendar ---------- */
export type CalendarCell = {
  date: string;
  day: number;
  count: number;
  isToday: boolean;
  isFuture: boolean;
};
export function monthLabel(year: number, month: number): string {
  return new Date(year, month, 1).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
}
/** Sunday-first grid; `null` cells pad the first week. month is 0-based. */
export function buildMonth(
  year: number,
  month: number,
  entries: TrackerEntry[],
  today = dayKey(),
): (CalendarCell | null)[] {
  const counts = new Map<string, number>();
  for (const e of entries) counts.set(e.date, (counts.get(e.date) ?? 0) + 1);
  const first = new Date(year, month, 1).getDay();
  const days = new Date(year, month + 1, 0).getDate();
  const cells: (CalendarCell | null)[] = Array(first).fill(null);
  for (let day = 1; day <= days; day++) {
    const date = dayKey(new Date(year, month, day));
    cells.push({
      date,
      day,
      count: counts.get(date) ?? 0,
      isToday: date === today,
      isFuture: date > today,
    });
  }
  return cells;
}

/* ---------- compare ---------- */
export type SpotDiff = {
  id: SpotId;
  label: string;
  a?: number;
  b?: number;
  delta: number | null;
};
export type SprintDiff = {
  id: SprintId;
  label: string;
  a?: number;
  b?: number;
  delta: number | null; // b - a, seconds (negative = faster)
  verdict: "faster" | "slower" | "same" | "none";
};
export type Comparison = {
  spots: SpotDiff[];
  totalA: Totals;
  totalB: Totals;
  pctDelta: number;
  sameSpots: boolean;
  sprints: SprintDiff[];
};
export function compareEntries(a: TrackerEntry, b: TrackerEntry): Comparison {
  const spotsDiff = spots.map((s) => {
    const av = a.shots[s.id];
    const bv = b.shots[s.id];
    return {
      id: s.id,
      label: s.label,
      a: av,
      b: bv,
      delta: av !== undefined && bv !== undefined ? bv - av : null,
    };
  });
  const sprintsDiff = sprints.map((s) => {
    const av = a.sprints[s.id];
    const bv = b.sprints[s.id];
    const delta =
      av !== undefined && bv !== undefined
        ? Math.round((bv - av) * 100) / 100
        : null;
    const verdict: SprintDiff["verdict"] =
      delta === null
        ? "none"
        : delta < 0
          ? "faster"
          : delta > 0
            ? "slower"
            : "same";
    return { id: s.id, label: s.label, a: av, b: bv, delta, verdict };
  });
  const totalA = totals(a);
  const totalB = totals(b);
  return {
    spots: spotsDiff,
    totalA,
    totalB,
    pctDelta: totalB.pct - totalA.pct,
    sameSpots: spotIds.every(
      (id) => (a.shots[id] === undefined) === (b.shots[id] === undefined),
    ),
    sprints: sprintsDiff,
  };
}
export function signed(n: number): string {
  return n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : "±0";
}
export function sprintDiffText(d: SprintDiff): string {
  if (d.a === undefined && d.b === undefined) return "Not logged";
  if (d.a === undefined || d.b === undefined)
    return `${d.a === undefined ? "—" : formatSeconds(d.a)} → ${d.b === undefined ? "—" : formatSeconds(d.b)}`;
  const base = `${formatSeconds(d.a)} → ${formatSeconds(d.b)}`;
  if (d.verdict === "same") return `${base} (no change)`;
  const abs = formatSeconds(Math.abs(d.delta as number));
  return d.verdict === "faster"
    ? `${base} (−${abs} faster)`
    : `${base} (+${abs} slower)`;
}
export function spotDiffText(d: SpotDiff): string {
  const f = (n?: number) => (n === undefined ? "—" : `${n}/10`);
  const base = `${f(d.a)} → ${f(d.b)}`;
  return d.delta === null ? base : `${base} (${signed(d.delta)})`;
}
/** Option label for a saved session; adds "· #n" when a date has several. */
export function entryLabels(entries: TrackerEntry[]): Map<string, string> {
  const sorted = sortEntries(entries);
  const perDate = new Map<string, number>();
  for (const e of sorted) perDate.set(e.date, (perDate.get(e.date) ?? 0) + 1);
  const seen = new Map<string, number>();
  const out = new Map<string, string>();
  for (const e of [...sorted].reverse()) {
    const n = (seen.get(e.date) ?? 0) + 1;
    seen.set(e.date, n);
    out.set(
      e.id,
      perDate.get(e.date)! > 1
        ? `${formatDate(e.date)} · #${n}`
        : formatDate(e.date),
    );
  }
  return out;
}
