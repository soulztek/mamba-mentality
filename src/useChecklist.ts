import { useEffect, useState } from "react";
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
) {
  const [initial] = useState(() => loadChecklist(key, ids, legacyDataKey));
  const [data, setData] = useState(initial.data);
  const [blocked, setBlocked] = useState(initial.blocked);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    if (blocked) return;
    try {
      localStorage.setItem(key, JSON.stringify(data));
    } catch {
      setBlocked(true);
    }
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
