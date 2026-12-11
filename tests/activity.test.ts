import { it, expect, afterEach } from "vitest";
import {
  ACTIVITY_KEY,
  GOALS_KEY,
  DEFAULT_TARGETS,
  addDays,
  backfillDays,
  clampTarget,
  loadActivity,
  loadTargets,
  mergeDays,
  sanitizeDays,
  sanitizeTargets,
  saveActivity,
  saveTargets,
  syncTabDay,
  weekDates,
  weekProgress,
  weekStart,
  weekStreak,
  withTab,
  type Targets,
} from "../src/activity";
import {
  CHECKLIST_KEY,
  DRIBBLING_CHECKLIST_KEY,
  SCORER_CHECKLIST_KEY,
  freshChecklist,
} from "../src/checklist";
import { scorerTaskIds } from "../src/workouts";
import { DATA_KEY, dayKey, freshStore } from "../src/model";
import { dribblingTaskIds } from "../src/dribbling";
import {
  PLAYERS_KEY,
  addPlayer,
  applyImport,
  buildExport,
  loadPlayers,
  parseExport,
  scopedKey,
  type PlayersStore,
} from "../src/players";
import { makePinRecord } from "../src/pin";

const ORIGINAL_TZ = process.env.TZ;
afterEach(() => {
  if (ORIGINAL_TZ === undefined) delete process.env.TZ;
  else process.env.TZ = ORIGINAL_TZ;
});
const read = (k: string) => JSON.parse(localStorage.getItem(k) ?? "null");

/* ---------- date bucketing ---------- */
it("buckets a moment into the LOCAL calendar day, not the UTC day", () => {
  const moment = new Date("2026-12-14T03:30:00Z");
  process.env.TZ = "America/New_York"; // 10:30 pm on the 13th
  expect(dayKey(moment)).toBe("2026-12-13");
  process.env.TZ = "Pacific/Auckland"; // 4:30 pm on the 14th
  expect(dayKey(moment)).toBe("2026-12-14");
  process.env.TZ = "America/Los_Angeles"; // 7:30 pm on the 13th
  expect(dayKey(moment)).toBe("2026-12-13");
  // 11:59 pm and 12:00 am local are different days.
  expect(dayKey(new Date(2026, 11, 13, 23, 59, 59))).toBe("2026-12-13");
  expect(dayKey(new Date(2026, 11, 14, 0, 0, 0))).toBe("2026-12-14");
});

it("weeks run Monday to Sunday, including across months and years", () => {
  // 2026-12-07 is a Monday.
  expect(weekStart("2026-12-07")).toBe("2026-12-07");
  expect(weekStart("2026-12-10")).toBe("2026-12-07");
  expect(weekStart("2026-12-13")).toBe("2026-12-07"); // Sunday belongs to the week before
  expect(weekStart("2026-12-14")).toBe("2026-12-14"); // next Monday starts a new week
  expect(weekDates("2026-12-13")).toEqual([
    "2026-12-07",
    "2026-12-08",
    "2026-12-09",
    "2026-12-10",
    "2026-12-11",
    "2026-12-12",
    "2026-12-13",
  ]);
  expect(weekStart("2027-01-01")).toBe("2026-12-28"); // Friday, crosses the year
  expect(weekDates("2027-01-01")[6]).toBe("2027-01-03");
  expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  expect(addDays("2024-02-28", 1)).toBe("2024-02-29");
});

it("week boundaries hold in other time zones and across daylight-saving changes", () => {
  for (const tz of ["America/New_York", "Pacific/Auckland", "Europe/London", "Australia/Lord_Howe"]) {
    process.env.TZ = tz;
    expect(weekStart("2026-12-13")).toBe("2026-12-07");
    expect(weekStart("2026-12-14")).toBe("2026-12-14");
    // US clocks spring forward on Sunday 2026-03-08 and fall back on 2026-11-01.
    for (const day of ["2026-03-08", "2026-11-01", "2026-04-05", "2026-10-04"]) {
      const week = weekDates(day);
      expect(new Set(week).size).toBe(7);
      expect(week.includes(day)).toBe(true);
      expect(week.map((d, i) => addDays(week[0], i))).toEqual(week);
    }
    expect(weekDates("2026-03-08")[0]).toBe("2026-03-02");
    expect(weekDates("2026-11-01")[0]).toBe("2026-10-26");
  }
});

/* ---------- log add / remove ---------- */
it("adds and removes a tab on a day without touching other tabs or days", () => {
  let days = withTab({}, "dribbling", "2026-12-10", true);
  days = withTab(days, "fundamentals", "2026-12-10", true);
  days = withTab(days, "fundamentals", "2026-12-11", true);
  expect(days).toEqual({
    "2026-12-10": ["fundamentals", "dribbling"], // stable tab order
    "2026-12-11": ["fundamentals"],
  });
  // Adding twice changes nothing.
  expect(withTab(days, "dribbling", "2026-12-10", true)).toBe(days);
  days = withTab(days, "dribbling", "2026-12-10", false);
  expect(days["2026-12-10"]).toEqual(["fundamentals"]);
  // Removing the last tab removes the day entirely.
  days = withTab(days, "fundamentals", "2026-12-11", false);
  expect(days["2026-12-11"]).toBeUndefined();
  expect(withTab(days, "scorer", "2026-12-20", false)).toBe(days);
});

it("syncTabDay logs a checked tab and removes it when everything is unchecked", () => {
  syncTabDay("p1", "scorer", "2026-12-11", true);
  syncTabDay("p1", "stretching", "2026-12-11", true);
  expect(read(scopedKey(ACTIVITY_KEY, "p1")).days).toEqual({
    "2026-12-11": ["scorer", "stretching"],
  });
  // Opening a tab with nothing checked must not erase an existing day...
  syncTabDay("p1", "scorer", "2026-12-11", false, false);
  expect(loadActivity("p1").days["2026-12-11"]).toEqual(["scorer", "stretching"]);
  // ...but unchecking the last box does.
  syncTabDay("p1", "scorer", "2026-12-11", false);
  expect(loadActivity("p1").days["2026-12-11"]).toEqual(["stretching"]);
  syncTabDay("p1", "stretching", "2026-12-11", false);
  expect(loadActivity("p1").days).toEqual({});
});

it("drops unknown tabs, bad dates and junk when reading a log", () => {
  expect(
    sanitizeDays({
      "2026-12-10": ["dribbling", "tracker", "nope", "dribbling"],
      "2026-02-31": ["scorer"],
      "12/10/2026": ["scorer"],
      "2026-12-09": [],
      "2026-12-08": "scorer",
    }),
  ).toEqual({ "2026-12-10": ["dribbling"] });
  expect(sanitizeDays(null)).toEqual({});
  expect(sanitizeDays([1, 2])).toEqual({});
  expect(
    mergeDays({ "2026-12-10": ["scorer"] }, { "2026-12-10": ["dribbling"], "2026-12-11": ["scorer"] }),
  ).toEqual({ "2026-12-10": ["scorer", "dribbling"], "2026-12-11": ["scorer"] });
});

it("never overwrites an unreadable log", () => {
  const key = scopedKey(ACTIVITY_KEY, "p1");
  localStorage.setItem(key, "{oops");
  expect(loadActivity("p1")).toEqual({ days: {}, corrupt: true });
  syncTabDay("p1", "scorer", "2026-12-11", true);
  expect(localStorage.getItem(key)).toBe("{oops");
  expect(localStorage.getItem(`${key}-unreadable`)).toBe("{oops");
});

/* ---------- one-time backfill ---------- */
it("backfills once from existing dated data and leaves the old keys alone", () => {
  const fund = freshChecklist("2026-12-09");
  fund.checks.warmup = true;
  const drib = freshChecklist("2026-12-10", dribblingTaskIds);
  const empty = freshChecklist("2026-12-11", scorerTaskIds); // nothing checked: not a workout day
  const old = freshStore("2026-12-01");
  old.current.counts.s0 = 5;
  old.history = [{ ...freshStore("2026-11-30").current, finished: true }];
  const raws: Record<string, string> = {
    [scopedKey(CHECKLIST_KEY, "p1")]: JSON.stringify(fund),
    [scopedKey(DRIBBLING_CHECKLIST_KEY, "p1")]: JSON.stringify(drib),
    [scopedKey(DATA_KEY, "p1")]: JSON.stringify(old),
    [scopedKey(SCORER_CHECKLIST_KEY, "p1")]: JSON.stringify(empty),
  };
  drib.checks[dribblingTaskIds[0]] = true;
  raws[scopedKey(DRIBBLING_CHECKLIST_KEY, "p1")] = JSON.stringify(drib);
  for (const [k, v] of Object.entries(raws)) localStorage.setItem(k, v);

  expect(backfillDays("p1")).toEqual({
    "2026-11-30": ["fundamentals"],
    "2026-12-01": ["fundamentals"],
    "2026-12-09": ["fundamentals"],
    "2026-12-10": ["dribbling"],
  });
  const first = loadActivity("p1");
  expect(first.days["2026-12-10"]).toEqual(["dribbling"]);
  expect(read(scopedKey(ACTIVITY_KEY, "p1")).backfilled).toBe(true);
  for (const [k, v] of Object.entries(raws)) expect(localStorage.getItem(k)).toBe(v);
  // Never runs twice: later changes to the old keys are not copied in again.
  localStorage.setItem(
    scopedKey(CHECKLIST_KEY, "p1"),
    JSON.stringify({ ...fund, date: "2026-12-12" }),
  );
  expect(loadActivity("p1").days).toEqual(first.days);
  // A player with nothing to copy gets an empty log, also just once.
  expect(loadActivity("p2")).toEqual({ days: {}, corrupt: false });
  expect(localStorage.getItem(scopedKey(ACTIVITY_KEY, "p2"))).not.toBeNull();
});

/* ---------- goals ---------- */
const hit: Targets = { ...DEFAULT_TARGETS };
it("defaults to each of the four tabs once a week, and stores targets per player", () => {
  expect(loadTargets("p1")).toEqual({ fundamentals: 1, scorer: 1, dribbling: 1, stretching: 1 });
  saveTargets("p1", { fundamentals: 3, scorer: 0, dribbling: 7, stretching: 1 });
  expect(loadTargets("p1")).toEqual({ fundamentals: 3, scorer: 0, dribbling: 7, stretching: 1 });
  expect(loadTargets("p2")).toEqual(DEFAULT_TARGETS);
  expect(read(scopedKey(GOALS_KEY, "p1")).version).toBe(1);
  // Out-of-range or junk values are clamped to 0-7.
  expect(clampTarget(-4)).toBe(0);
  expect(clampTarget(12)).toBe(7);
  expect(clampTarget(2.6)).toBe(3);
  expect(sanitizeTargets({ fundamentals: 99, scorer: -1, dribbling: "x" })).toEqual({
    fundamentals: 7,
    scorer: 0,
    dribbling: 1,
    stretching: 1,
  });
});

it("counts distinct days per tab inside Monday-Sunday and reports overall progress", () => {
  const days = {
    "2026-12-06": ["fundamentals"], // Sunday of the week before: not counted
    "2026-12-07": ["fundamentals", "scorer"],
    "2026-12-08": ["fundamentals"],
    "2026-12-13": ["stretching"], // Sunday: counted
    "2026-12-14": ["dribbling"], // next Monday: not counted
  } as const;
  const w = weekProgress(days as never, { fundamentals: 2, scorer: 1, dribbling: 1, stretching: 1 }, "2026-12-10");
  expect(w.start).toBe("2026-12-07");
  expect(w.end).toBe("2026-12-13");
  expect(w.tabs.map((t) => [t.tab, t.done, t.target, t.met])).toEqual([
    ["fundamentals", 2, 2, true],
    ["scorer", 1, 1, true],
    ["dribbling", 0, 1, false],
    ["stretching", 1, 1, true],
  ]);
  expect(w.totalDone).toBe(4);
  expect(w.totalTarget).toBe(5);
  expect(w.hit).toBe(false);
  expect(w.activeDays).toBe(3);
  // Overshooting a target never inflates the overall total.
  const over = weekProgress(
    { "2026-12-07": ["scorer"], "2026-12-08": ["scorer"], "2026-12-09": ["scorer"] },
    { ...hit, scorer: 1 },
    "2026-12-09",
  );
  expect(over.totalDone).toBe(1);
});

it("hits the goal when every targeted tab is met; tabs at 0 are left out; all-zero is no goal", () => {
  const days = withTab(
    withTab(withTab(withTab({}, "fundamentals", "2026-12-07", true), "scorer", "2026-12-08", true), "dribbling", "2026-12-09", true),
    "stretching",
    "2026-12-13",
    true,
  );
  expect(weekProgress(days, hit, "2026-12-10").hit).toBe(true);
  expect(weekProgress(days, hit, "2026-12-14").hit).toBe(false); // new week starts fresh
  const noStretch = weekProgress(withTab(days, "stretching", "2026-12-13", false), { ...hit, stretching: 0 }, "2026-12-10");
  expect(noStretch.hit).toBe(true);
  expect(noStretch.tabs).toHaveLength(3);
  const off = weekProgress(days, { fundamentals: 0, scorer: 0, dribbling: 0, stretching: 0 }, "2026-12-10");
  expect(off.hasGoal).toBe(false);
  expect(off.hit).toBe(false);
});

it("counts weeks in a row; an unfinished current week never resets the streak", () => {
  const goalWeek = (monday: string) =>
    (["fundamentals", "scorer", "dribbling", "stretching"] as const).map(
      (tab, i) => [addDays(monday, i), tab] as const,
    );
  let days = {};
  for (const monday of ["2026-11-23", "2026-11-30", "2026-12-07"])
    for (const [d, tab] of goalWeek(monday)) days = withTab(days, tab, d, true);
  expect(weekStreak(days, hit, "2026-12-10")).toBe(3);
  // Current week (Dec 14) has nothing yet: the streak from earlier weeks still shows.
  expect(weekStreak(days, hit, "2026-12-14")).toBe(3);
  // A gap week ends it.
  expect(weekStreak(days, hit, "2026-12-28")).toBe(0);
  for (const [d, tab] of goalWeek("2026-12-14")) days = withTab(days, tab, d, true);
  expect(weekStreak(days, hit, "2026-12-16")).toBe(4);
  expect(weekStreak({}, hit, "2026-12-16")).toBe(0);
});

/* ---------- export / import ---------- */
function twoPlayers(): { store: PlayersStore; id: string } {
  const res = addPlayer({ version: 1, players: [], lastId: null }, "Jayce", {
    salt: "00",
    hash: "SECRETHASH",
    fails: 0,
    lockedUntil: 0,
  });
  localStorage.setItem(PLAYERS_KEY, JSON.stringify(res.store));
  return { store: res.store, id: res.player.id };
}
it("exports the activity log and goals (no PIN data) and imports them as a new player", async () => {
  const { store, id } = twoPlayers();
  saveActivity(id, { "2026-12-09": ["fundamentals", "dribbling"], "2026-12-10": ["stretching"] });
  saveTargets(id, { fundamentals: 2, scorer: 0, dribbling: 1, stretching: 3 });
  const file = buildExport(store, [id]);
  expect(file.players[0].activity).toEqual({
    "2026-12-09": ["fundamentals", "dribbling"],
    "2026-12-10": ["stretching"],
  });
  expect(file.players[0].goals).toEqual({ fundamentals: 2, scorer: 0, dribbling: 1, stretching: 3 });
  const json = JSON.stringify(file);
  expect(json).not.toContain("SECRETHASH");
  expect(json).not.toMatch(/"pin"|salt|hash/);

  // A different phone.
  localStorage.clear();
  const fresh = loadPlayers();
  const summary = applyImport(fresh, parseExport(json));
  expect(summary.added).toEqual(["Jayce"]);
  expect(summary.days).toBe(2);
  const newId = summary.store.players[0].id;
  expect(loadActivity(newId).days).toEqual(file.players[0].activity);
  expect(loadTargets(newId)).toEqual(file.players[0].goals);
  expect(summary.store.players[0].pin).toBeUndefined();
});

it("importing into a player with the same name merges days and keeps their goals", () => {
  const { store, id } = twoPlayers();
  saveActivity(id, { "2026-12-09": ["fundamentals"] });
  saveTargets(id, { fundamentals: 5, scorer: 5, dribbling: 5, stretching: 5 });
  const file = {
    app: "mamba-mentality",
    version: 1,
    exportedAt: "",
    players: [
      {
        name: "jayce",
        tracker: [],
        checklists: {},
        activity: { "2026-12-09": ["dribbling"], "2026-12-12": ["scorer"], "2026-12-13": ["bogus"] },
        goals: { fundamentals: 0, scorer: 0, dribbling: 0, stretching: 0 },
      },
    ],
  };
  const summary = applyImport(store, parseExport(JSON.stringify(file)));
  expect(summary.merged).toEqual(["Jayce"]);
  expect(summary.days).toBe(2);
  expect(loadActivity(id).days).toEqual({
    "2026-12-09": ["fundamentals", "dribbling"],
    "2026-12-12": ["scorer"],
  });
  expect(loadTargets(id).fundamentals).toBe(5);
});

it("still imports older files with no activity or goals, and ignores junk in them", () => {
  const old = JSON.stringify({
    app: "mamba-mentality",
    version: 1,
    exportedAt: "",
    players: [{ name: "Ava", tracker: [], checklists: {} }],
  });
  const parsed = parseExport(old);
  expect(parsed.players[0].activity).toBeUndefined();
  const summary = applyImport(loadPlayers(), parsed);
  expect(summary.added).toEqual(["Ava"]);
  expect(summary.days).toBe(0);
  expect(loadTargets(summary.store.players[0].id)).toEqual(DEFAULT_TARGETS);
  const junk = parseExport(
    JSON.stringify({
      app: "mamba-mentality",
      version: 1,
      players: [{ name: "Bo", activity: "nope", goals: [1, 2], checklists: {} }],
    }),
  );
  expect(junk.players[0].activity).toBeUndefined();
  expect(junk.players[0].goals).toEqual(DEFAULT_TARGETS);
});

it("export of a player with a Parent PIN set never includes either PIN", async () => {
  const { store, id } = twoPlayers();
  const withParent = { ...store, parentPin: await makePinRecord("8642") };
  expect(JSON.stringify(buildExport(withParent, [id]))).not.toContain(withParent.parentPin.hash);
});
