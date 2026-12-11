/*
 * Player profiles live only in this browser's localStorage. No accounts, no
 * passwords, no network. Each player's logs are stored under keys suffixed
 * with that player's id, so players never see each other's data.
 */
import {
  CHECKLIST_KEY,
  DRIBBLING_CHECKLIST_KEY,
  SCORER_CHECKLIST_KEY,
  parseChecklist,
  taskIds,
  type Checklist,
} from "./checklist";
import { DATA_KEY } from "./model";
import {
  ACTIVITY_KEY,
  GOALS_KEY,
  countNewDays,
  loadActivity,
  loadTargets,
  mergeDays,
  sanitizeDays,
  sanitizeTargets,
  saveActivity,
  saveTargets,
  type ActivityDays,
  type Targets,
} from "./activity";
import { sanitizePin, type PinRecord } from "./pin";

import { dribblingTaskIds } from "./dribbling";
import { STRETCHING_CHECKLIST_KEY, stretchingTaskIds } from "./stretching";
import { scorerTaskIds } from "./workouts";
import {
  TRACKER_KEY,
  loadTracker,
  parseTracker,
  saveTracker,
  type TrackerEntry,
} from "./tracker";

export const PLAYERS_KEY = "mamba-players-v1";
export const MAX_NAME = 20;
export const MAX_PLAYERS = 12;
export const MIGRATED_PLAYER = { id: "jayce", name: "Jayce" } as const;

export type Player = { id: string; name: string; pin?: PinRecord };
export type PlayersStore = {
  version: 1;
  players: Player[];
  lastId: string | null;
  /** Optional device "Parent PIN" that can reset any player's PIN. */
  parentPin?: PinRecord;
};

/** Every per-player storage key, with the function that reads it for export. */
const DATA_BASE_KEYS = [
  CHECKLIST_KEY,
  SCORER_CHECKLIST_KEY,
  DRIBBLING_CHECKLIST_KEY,
  STRETCHING_CHECKLIST_KEY,
  TRACKER_KEY,
  DATA_KEY,
  ACTIVITY_KEY,
  GOALS_KEY,
];
export function scopedKey(base: string, playerId: string): string {
  return `${base}::${playerId}`;
}

/* ---------- names ---------- */
export function cleanName(raw: string): string {
  return raw
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_NAME)
    .trim();
}
export function nameError(
  raw: string,
  players: Player[],
  exceptId?: string,
): string | null {
  const name = cleanName(raw);
  if (!name) return "Type a first name or nickname.";
  if (
    players.some(
      (p) => p.id !== exceptId && p.name.toLowerCase() === name.toLowerCase(),
    )
  )
    return `There is already a player named ${name}.`;
  if (exceptId === undefined && players.length >= MAX_PLAYERS)
    return `This phone can hold up to ${MAX_PLAYERS} players.`;
  return null;
}
function newPlayerId(): string {
  return `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

/* ---------- store ---------- */
const empty = (): PlayersStore => ({ version: 1, players: [], lastId: null });
function sanitizeStore(v: any): PlayersStore | null {
  if (!v || v.version !== 1 || !Array.isArray(v.players)) return null;
  const seen = new Set<string>();
  const players: Player[] = [];
  for (const p of v.players) {
    if (
      p &&
      typeof p.id === "string" &&
      /^[a-z0-9]{1,40}$/.test(p.id) &&
      typeof p.name === "string" &&
      !seen.has(p.id)
    ) {
      const name = cleanName(p.name);
      if (name) {
        seen.add(p.id);
        const pin = sanitizePin(p.pin);
        players.push(pin ? { id: p.id, name, pin } : { id: p.id, name });
      }
    }
  }
  const lastId = players.some((p) => p.id === v.lastId) ? v.lastId : null;
  const parentPin = sanitizePin(v.parentPin);
  return parentPin
    ? { version: 1, players, lastId, parentPin }
    : { version: 1, players, lastId };
}
export function savePlayers(store: PlayersStore): boolean {
  try {
    localStorage.setItem(PLAYERS_KEY, JSON.stringify(store));
    return true;
  } catch {
    return false;
  }
}
/**
 * One-time migration: data saved by the single-player versions of the app is
 * copied into a "Jayce" profile. The old keys are left untouched.
 */
export function migrateLegacyData(): PlayersStore | null {
  const hasLegacy = DATA_BASE_KEYS.some(
    (k) => localStorage.getItem(k) !== null,
  );
  if (!hasLegacy) return null;
  const { id, name } = MIGRATED_PLAYER;
  for (const base of DATA_BASE_KEYS) {
    const raw = localStorage.getItem(base);
    if (raw !== null && localStorage.getItem(scopedKey(base, id)) === null)
      localStorage.setItem(scopedKey(base, id), raw);
  }
  return { version: 1, players: [{ id, name }], lastId: id };
}
export function loadPlayers(): PlayersStore {
  try {
    const raw = localStorage.getItem(PLAYERS_KEY);
    if (raw) {
      let parsed: PlayersStore | null = null;
      try {
        parsed = sanitizeStore(JSON.parse(raw));
      } catch {
        parsed = null;
      }
      if (parsed) return parsed;
      // Unreadable list: keep a copy, never silently overwrite it.
      localStorage.setItem(`${PLAYERS_KEY}-unreadable`, raw);
      return empty();
    }
    const migrated = migrateLegacyData();
    if (migrated) {
      savePlayers(migrated);
      return migrated;
    }
  } catch {
    /* Storage may be blocked; the app still works for this visit. */
  }
  return empty();
}

export function addPlayer(
  store: PlayersStore,
  rawName: string,
  pin?: PinRecord,
): { store: PlayersStore; player: Player } {
  const player: Player = { id: newPlayerId(), name: cleanName(rawName) };
  if (pin) player.pin = pin;
  return {
    player,
    store: { ...store, players: [...store.players, player], lastId: player.id },
  };
}
export function renamePlayer(
  store: PlayersStore,
  id: string,
  rawName: string,
): PlayersStore {
  return {
    ...store,
    players: store.players.map((p) =>
      p.id === id ? { ...p, name: cleanName(rawName) } : p,
    ),
  };
}
export function setPlayerPin(
  store: PlayersStore,
  id: string,
  pin: PinRecord | undefined,
): PlayersStore {
  return {
    ...store,
    players: store.players.map((p) => {
      if (p.id !== id) return p;
      const { pin: _old, ...rest } = p;
      return pin ? { ...rest, pin } : rest;
    }),
  };
}
/** Saves an updated try counter / lock for a player's PIN. */
export function updatePlayerPin(
  store: PlayersStore,
  id: string,
  pin: PinRecord,
): PlayersStore {
  return {
    ...store,
    players: store.players.map((p) => (p.id === id ? { ...p, pin } : p)),
  };
}
export function removePlayer(store: PlayersStore, id: string): PlayersStore {
  try {
    for (const base of DATA_BASE_KEYS)
      localStorage.removeItem(scopedKey(base, id));
  } catch {
    /* ignore */
  }
  const players = store.players.filter((p) => p.id !== id);
  return {
    ...store,
    players,
    lastId: store.lastId === id ? null : store.lastId,
  };
}

/* ---------- export / import ---------- */
export const EXPORT_APP = "mamba-mentality";
export const MAX_IMPORT_BYTES = 5_000_000;
export type PlayerExport = {
  name: string;
  tracker: TrackerEntry[];
  /** Workout days: date -> tabs done. Missing in older files. */
  activity?: ActivityDays;
  /** Weekly targets per tab (0-7). Missing in older files. */
  goals?: Targets;
  checklists: {
    fundamentals?: Checklist;
    scorer?: Checklist;
    dribbling?: Checklist;
    stretching?: Checklist;
  };
};
export type ExportFile = {
  app: typeof EXPORT_APP;
  version: 1;
  exportedAt: string;
  players: PlayerExport[];
};
const checklistSources = [
  ["fundamentals", CHECKLIST_KEY, taskIds],
  ["scorer", SCORER_CHECKLIST_KEY, scorerTaskIds],
  ["dribbling", DRIBBLING_CHECKLIST_KEY, dribblingTaskIds],
  ["stretching", STRETCHING_CHECKLIST_KEY, stretchingTaskIds],
] as const;

export function buildExport(
  store: PlayersStore,
  ids: string[],
  now: Date = new Date(),
): ExportFile {
  const players: PlayerExport[] = [];
  for (const p of store.players.filter((x) => ids.includes(x.id))) {
    const checklists: PlayerExport["checklists"] = {};
    for (const [name, base, taskList] of checklistSources) {
      try {
        const raw = localStorage.getItem(scopedKey(base, p.id));
        if (raw) checklists[name] = parseChecklist(raw, taskList);
      } catch {
        /* skip unreadable checklist */
      }
    }
    players.push({
      name: p.name,
      tracker: loadTracker(scopedKey(TRACKER_KEY, p.id)).entries,
      activity: loadActivity(p.id).days,
      goals: loadTargets(p.id),
      checklists,
    });
  }
  return {
    app: EXPORT_APP,
    version: 1,
    exportedAt: now.toISOString(),
    players,
  };
}
export function exportFileName(
  store: PlayersStore,
  ids: string[],
  now: Date = new Date(),
): string {
  const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const who =
    ids.length === 1
      ? (store.players.find((p) => p.id === ids[0])?.name ?? "player")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "") || "player"
      : "all-players";
  return `mamba-mentality-${who}-${day}.json`;
}
export function parseExport(raw: string): ExportFile {
  if (raw.length > MAX_IMPORT_BYTES) throw new Error("That file is too large.");
  let v: any;
  try {
    v = JSON.parse(raw);
  } catch {
    throw new Error("That isn't a Mamba Mentality logs file.");
  }
  if (
    !v ||
    v.app !== EXPORT_APP ||
    v.version !== 1 ||
    !Array.isArray(v.players) ||
    v.players.length === 0 ||
    v.players.length > MAX_PLAYERS
  )
    throw new Error("That isn't a Mamba Mentality logs file.");
  const players: PlayerExport[] = [];
  for (const p of v.players) {
    const name = typeof p?.name === "string" ? cleanName(p.name) : "";
    if (!name) continue;
    let tracker: TrackerEntry[] = [];
    try {
      tracker = parseTracker(
        JSON.stringify({ version: 1, entries: p.tracker }),
      ).entries;
    } catch {
      /* no usable assessment entries */
    }
    const checklists: PlayerExport["checklists"] = {};
    for (const [key, , taskList] of checklistSources) {
      try {
        if (p.checklists?.[key])
          checklists[key] = parseChecklist(
            JSON.stringify(p.checklists[key]),
            taskList,
          );
      } catch {
        /* skip unreadable checklist */
      }
    }
    const entry: PlayerExport = { name, tracker, checklists };
    if (p.activity && typeof p.activity === "object")
      entry.activity = sanitizeDays(p.activity);
    if (p.goals && typeof p.goals === "object")
      entry.goals = sanitizeTargets(p.goals);
    players.push(entry);
  }
  if (players.length === 0) throw new Error("That file has no players in it.");
  return {
    app: EXPORT_APP,
    version: 1,
    exportedAt: typeof v.exportedAt === "string" ? v.exportedAt : "",
    players,
  };
}
export type ImportSummary = {
  store: PlayersStore;
  added: string[];
  merged: string[];
  entries: number;
  /** Workout days added to activity logs. */
  days: number;
  skipped: string[];
};
/** New names become new players. A name already on this phone gets the file's assessment entries merged in (existing entries win). */
export function applyImport(
  store: PlayersStore,
  file: ExportFile,
): ImportSummary {
  let next = store;
  const added: string[] = [];
  const merged: string[] = [];
  const skipped: string[] = [];
  let entries = 0;
  let days = 0;
  for (const p of file.players) {
    const existing = next.players.find(
      (x) => x.name.toLowerCase() === p.name.toLowerCase(),
    );
    if (existing) {
      const key = scopedKey(TRACKER_KEY, existing.id);
      const current = loadTracker(key);
      if (current.corrupt) {
        skipped.push(p.name);
        continue;
      }
      const have = new Set(current.entries.map((e) => e.id));
      const fresh = p.tracker.filter((e) => !have.has(e.id));
      if (fresh.length && !saveTracker([...current.entries, ...fresh], key)) {
        skipped.push(p.name);
        continue;
      }
      entries += fresh.length;
      // Workout days are merged too (union of tabs); this phone's weekly targets stay as they are.
      if (p.activity) {
        const log = loadActivity(existing.id);
        const added = countNewDays(log.days, p.activity);
        if (!log.corrupt && added > 0 && saveActivity(existing.id, mergeDays(log.days, p.activity)))
          days += added;
      }
      merged.push(existing.name);
      continue;
    }
    if (nameError(p.name, next.players)) {
      skipped.push(p.name);
      continue;
    }
    const res = addPlayer(next, p.name);
    try {
      if (p.tracker.length)
        saveTracker(p.tracker, scopedKey(TRACKER_KEY, res.player.id));
      // Saving the log (even an empty one) also stops the one-time backfill from guessing.
      if (p.activity && !saveActivity(res.player.id, p.activity))
        throw new Error("could not save the log");
      if (p.goals) saveTargets(res.player.id, p.goals);
      for (const [name, base] of checklistSources)
        if (p.checklists[name])
          localStorage.setItem(
            scopedKey(base, res.player.id),
            JSON.stringify(p.checklists[name]),
          );
    } catch {
      skipped.push(p.name);
      continue;
    }
    next = { ...res.store, lastId: store.lastId };
    entries += p.tracker.length;
    days += Object.keys(p.activity ?? {}).length;
    added.push(res.player.name);
  }
  if (next !== store) savePlayers(next);
  return { store: next, added, merged, entries, days, skipped };
}
