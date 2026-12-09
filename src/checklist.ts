import { dayKey, UI_KEY, stations } from "./model";
import { isWorkoutId, scorerTaskIds, type WorkoutId } from "./workouts";
export const CHECKLIST_KEY = "jayce-champion-checklist-v1";
export const SCORER_CHECKLIST_KEY = "jayce-champion-scorer-checklist-v1";
export const DRIBBLING_CHECKLIST_KEY = "jayce-champion-dribbling-checklist-v2";
export const taskIds = [
  "warmup",
  ...stations.map((_, i) => `s${i}`),
  ...["layup", "pullup"].flatMap((type) =>
    [0, 1, 2].flatMap((move) =>
      ["right", "left"].map((side) => `${type}-${move}-${side}`),
    ),
  ),
];
export { scorerTaskIds };
export type Checklist = {
  version: 1;
  date: string;
  checks: Record<string, boolean>;
};
export function freshChecklist(
  date = dayKey(),
  ids: readonly string[] = taskIds,
): Checklist {
  return {
    version: 1,
    date,
    checks: Object.fromEntries(ids.map((id) => [id, false])),
  };
}
export function currentDay(
  data: Checklist,
  date = dayKey(),
  ids: readonly string[] = taskIds,
): Checklist {
  return data.date === date ? data : freshChecklist(date, ids);
}
export function parseChecklist(
  raw: string,
  ids: readonly string[] = taskIds,
): Checklist {
  const v = JSON.parse(raw);
  if (
    !v ||
    v.version !== 1 ||
    typeof v.date !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(v.date) ||
    !v.checks ||
    ids.some((id) => typeof v.checks[id] !== "boolean")
  )
    throw Error("Unreadable checklist");
  return {
    version: 1,
    date: v.date,
    checks: Object.fromEntries(ids.map((id) => [id, v.checks[id]])),
  };
}
export function loadChecklist(
  key = CHECKLIST_KEY,
  ids: readonly string[] = taskIds,
  legacyDataKey?: string,
): { data: Checklist; blocked: boolean } {
  try {
    const raw = localStorage.getItem(key);
    if (raw)
      return {
        data: currentDay(parseChecklist(raw, ids), dayKey(), ids),
        blocked: false,
      };
    const data = freshChecklist(dayKey(), ids);
    // One-time migration only: leave old app data intact, and only mark five-make targets met today.
    if (legacyDataKey)
      try {
        const old = JSON.parse(localStorage.getItem(legacyDataKey) || "null");
        if (old?.current?.date === data.date) {
          for (const id of ids) {
            data.checks[id] =
              id === "warmup"
                ? old.current.warmup?.length === 5 &&
                  old.current.warmup.every((x: unknown) => x === true)
                : typeof old.current.counts?.[id] === "number" &&
                  old.current.counts[id] >= 5;
          }
        }
      } catch {
        /* A corrupt old format never blocks a fresh checklist. */
      }
    return { data, blocked: false };
  } catch {
    return { data: freshChecklist(dayKey(), ids), blocked: true };
  }
}
export function loadWorkout(): WorkoutId {
  try {
    const raw = localStorage.getItem(UI_KEY);
    if (!raw) return "fundamentals";
    const v = JSON.parse(raw);
    return isWorkoutId(v?.workout) ? v.workout : "fundamentals";
  } catch {
    return "fundamentals";
  }
}
export function saveWorkout(workout: WorkoutId): void {
  try {
    localStorage.setItem(UI_KEY, JSON.stringify({ workout }));
  } catch {
    /* Preference may not last; the workout still works. */
  }
}
