import { useEffect, useRef, useState } from "react";
import { syncTabDay, type GoalTab } from "./activity";
import { dayKey } from "./model";
import {
  currentDay,
  freshChecklist,
  loadChecklist,
  type Checklist,
} from "./checklist";
export function useChecklist(
  key: string,
  ids: readonly string[],
  legacyDataKey?: string,
  /** When set, checking a box also records the day in this player's activity log. */
  log?: { playerId: string; tab: GoalTab },
) {
  const [initial] = useState(() => loadChecklist(key, ids, legacyDataKey));
  const [data, setData] = useState(initial.data);
  const [blocked, setBlocked] = useState(initial.blocked);
  const [notice, setNotice] = useState("");
  const first = useRef(true);
  useEffect(() => {
    if (blocked) return;
    try {
      localStorage.setItem(key, JSON.stringify(data));
    } catch {
      setBlocked(true);
      return;
    }
    if (log) {
      const any = ids.some((id) => data.checks[id]);
      // Opening a tab only ever adds; unchecking the last box removes the day.
      syncTabDay(log.playerId, log.tab, data.date, any, !first.current);
    }
    first.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, blocked, key]);
  useEffect(() => {
    const tick = () => setData((prev) => currentDay(prev, dayKey(), ids));
    const id = window.setInterval(tick, 10000);
    window.addEventListener("focus", tick);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", tick);
    };
  }, [ids]);
  function toggle(id: string) {
    setData((prev) => {
      const today = currentDay(prev, dayKey(), ids);
      return { ...today, checks: { ...today.checks, [id]: !today.checks[id] } };
    });
  }
  function clear(): Checklist {
    const next = freshChecklist(dayKey(), ids);
    setData(next);
    setBlocked(false);
    return next;
  }
  return { data, blocked, notice, setNotice, toggle, clear, ids };
}
