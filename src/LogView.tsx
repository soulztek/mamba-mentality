import { useMemo, useState } from "react";
import { Icon } from "./Icon";
import {
  GOAL_TABS,
  GOAL_TAB_LABEL,
  loadActivity,
  loadTargets,
  parseDay,
  weekProgress,
  weekStreak,
  type ActivityDays,
  type GoalTab,
  type Targets,
} from "./activity";
import { dayKey } from "./model";
import {
  TRACKER_KEY,
  formatDate,
  loadTracker,
  monthLabel,
} from "./tracker";
import { scopedKey } from "./players";

const shortDay = (date: string) =>
  parseDay(date).toLocaleDateString("en-US", { month: "short", day: "numeric" });

/** "Dec 7 – 13" or "Nov 30 – Dec 6". */
export function weekRangeLabel(start: string, end: string): string {
  const s = parseDay(start);
  const e = parseDay(end);
  return s.getMonth() === e.getMonth()
    ? `${shortDay(start)} – ${e.getDate()}`
    : `${shortDay(start)} – ${shortDay(end)}`;
}

/** Weekly goal: overall ring, one row per tab, a calm "Week goal hit" when done. */
export function WeekGoalCard({
  days,
  targets,
  today = dayKey(),
  title = "This week",
}: {
  days: ActivityDays;
  targets: Targets;
  today?: string;
  title?: string;
}) {
  const week = weekProgress(days, targets, today);
  const streak = weekStreak(days, targets, today);
  const pct = week.totalTarget ? week.totalDone / week.totalTarget : 0;
  const R = 26;
  const C = 2 * Math.PI * R;
  return (
    <section className="card week-card" aria-label={title}>
      <div className="week-head">
        <div>
          <h2>{title}</h2>
          <p className="week-range">{weekRangeLabel(week.start, week.end)}</p>
        </div>
        {week.hasGoal && (
          <div
            className={`week-ring ${week.hit ? "hit" : ""}`}
            role="img"
            aria-label={`${week.totalDone} of ${week.totalTarget} done this week`}
          >
            <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true">
              <circle cx="32" cy="32" r={R} className="ring-bg" />
              <circle
                cx="32"
                cy="32"
                r={R}
                className="ring-fg"
                strokeDasharray={C}
                strokeDashoffset={C * (1 - pct)}
                transform="rotate(-90 32 32)"
              />
            </svg>
            <span>
              {week.totalDone}
              <small>/{week.totalTarget}</small>
            </span>
          </div>
        )}
      </div>
      {!week.hasGoal ? (
        <p className="muted">
          No weekly goal is set. A grown-up can choose one in Manage players &amp;
          logs.
        </p>
      ) : (
        <>
          {week.hit ? (
            <p className="goal-hit" role="status">
              <Icon name="check" size={18} /> Week goal hit
            </p>
          ) : (
            <p className="week-note" role="status">
              {week.totalDone === 0
                ? "A fresh week. Start with any tab."
                : `Nice work. ${week.totalDone} of ${week.totalTarget} done so far.`}
            </p>
          )}
          {streak >= 2 && (
            <p className="streak">
              <Icon name="flame" size={16} /> {streak} weeks in a row
            </p>
          )}
          <ul className="goal-list">
            {week.tabs.map((t) => (
              <li key={t.tab} className={t.met ? "met" : ""}>
                <span className="goal-name">
                  <i className={`tab-dot t-${t.tab}`} aria-hidden="true" />
                  {GOAL_TAB_LABEL[t.tab]}
                </span>
                <span className="goal-count">
                  {t.met && <Icon name="check" size={15} />}
                  <span
                    aria-label={`${Math.min(t.done, t.target)} of ${t.target}`}
                  >
                    {Math.min(t.done, t.target)}/{t.target}
                  </span>
                </span>
                <span className="goal-bar" aria-hidden="true">
                  <b
                    style={{
                      width: `${Math.min(100, (t.done / t.target) * 100)}%`,
                    }}
                  />
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

type Cell = {
  date: string;
  day: number;
  tabs: GoalTab[];
  assessed: boolean;
  isToday: boolean;
  isFuture: boolean;
};
/** Monday-first month grid (`null` pads the first week). month is 0-based. */
export function buildLogMonth(
  year: number,
  month: number,
  days: ActivityDays,
  assessDates: ReadonlySet<string>,
  today = dayKey(),
): (Cell | null)[] {
  const lead = (new Date(year, month, 1).getDay() + 6) % 7;
  const count = new Date(year, month + 1, 0).getDate();
  const cells: (Cell | null)[] = Array(lead).fill(null);
  for (let day = 1; day <= count; day++) {
    const date = dayKey(new Date(year, month, day));
    cells.push({
      date,
      day,
      tabs: days[date] ?? [],
      assessed: assessDates.has(date),
      isToday: date === today,
      isFuture: date > today,
    });
  }
  return cells;
}

export default function LogView({
  playerId,
  playerName,
}: {
  playerId: string;
  playerName: string;
}) {
  const [{ days, corrupt }] = useState(() => loadActivity(playerId));
  const [targets] = useState(() => loadTargets(playerId));
  const [assessments] = useState(() => {
    const byDate = new Map<string, number>();
    for (const e of loadTracker(scopedKey(TRACKER_KEY, playerId)).entries)
      byDate.set(e.date, (byDate.get(e.date) ?? 0) + 1);
    return byDate;
  });
  const today = dayKey();
  const [selected, setSelected] = useState<string>(today);
  const [view, setView] = useState(() => {
    const [y, m] = today.split("-").map(Number);
    return { y, m: m - 1 };
  });
  const assessDates = useMemo(() => new Set(assessments.keys()), [assessments]);
  const cells = useMemo(
    () => buildLogMonth(view.y, view.m, days, assessDates, today),
    [view, days, assessDates, today],
  );
  const [ty, tm] = today.split("-").map(Number);
  const atCurrent = view.y === ty && view.m === tm - 1;
  function shift(delta: number) {
    const d = new Date(view.y, view.m + delta, 1);
    setView({ y: d.getFullYear(), m: d.getMonth() });
  }
  const trainedThisMonth = cells.filter((c) => c && c.tabs.length).length;
  const picked = days[selected] ?? [];
  const pickedAssess = assessments.get(selected) ?? 0;

  return (
    <div role="tabpanel" id="panel-log" aria-labelledby="tab-log" className="log-view">
      <section className="intro">
        <h2>{playerName}’s log</h2>
        <p>Every workout day, saved here automatically. Just check a box in any workout.</p>
        <p className="small">Saved only on this device. No accounts. No tracking.</p>
      </section>
      {corrupt && (
        <div role="alert" className="notice">
          This device could not read the saved log. It was left untouched.
        </div>
      )}
      <WeekGoalCard days={days} targets={targets} today={today} />
      <section className="card calendar log-cal" aria-label="Workout calendar">
        <div className="cal-head">
          <button
            type="button"
            className="cal-nav"
            aria-label="Previous month"
            onClick={() => shift(-1)}
          >
            ‹
          </button>
          <h2 aria-live="polite">{monthLabel(view.y, view.m)}</h2>
          <button
            type="button"
            className="cal-nav"
            aria-label="Next month"
            disabled={atCurrent}
            onClick={() => shift(1)}
          >
            ›
          </button>
        </div>
        <div className="cal-grid" role="grid" aria-label={monthLabel(view.y, view.m)}>
          {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
            <span key={i} className="cal-dow" aria-hidden="true">
              {d}
            </span>
          ))}
          {cells.map((c, i) =>
            c ? (
              <button
                key={c.date}
                type="button"
                role="gridcell"
                disabled={c.isFuture}
                className={`cal-day log-day ${c.tabs.length ? "has" : ""} ${c.isToday ? "today" : ""} ${selected === c.date ? "sel" : ""}`}
                aria-label={`${formatDate(c.date)}${c.tabs.length ? `: ${c.tabs.map((t) => GOAL_TAB_LABEL[t]).join(", ")}` : ""}${c.assessed ? ", assessment" : ""}`}
                aria-pressed={selected === c.date}
                onClick={() => setSelected(c.date)}
              >
                {c.day}
                {(c.tabs.length > 0 || c.assessed) && (
                  <span className="log-dots" aria-hidden="true">
                    {c.tabs.map((t) => (
                      <i key={t} className={`tab-dot t-${t}`} />
                    ))}
                    {c.assessed && <i className="tab-dot t-assess" />}
                  </span>
                )}
              </button>
            ) : (
              <span key={`pad-${i}`} />
            ),
          )}
        </div>
        <ul className="legend" aria-label="Key">
          {GOAL_TABS.map((t) => (
            <li key={t}>
              <i className={`tab-dot t-${t}`} aria-hidden="true" />
              {GOAL_TAB_LABEL[t]}
            </li>
          ))}
          <li>
            <i className="tab-dot t-assess" aria-hidden="true" />
            Assessment
          </li>
        </ul>
        {trainedThisMonth > 0 && (
          <p className="month-total" role="status">
            {trainedThisMonth} workout {trainedThisMonth === 1 ? "day" : "days"} in{" "}
            {monthLabel(view.y, view.m).split(" ")[0]}
          </p>
        )}
      </section>
      <section className="card day-detail" aria-label="Day details" aria-live="polite">
        <h3>
          {selected === today ? "Today" : formatDate(selected)}
          {selected === today && <small> · {shortDay(selected)}</small>}
        </h3>
        {picked.length === 0 && pickedAssess === 0 ? (
          <p className="muted">
            {selected === today
              ? "Nothing yet today. Start whenever you’re ready."
              : "Rest day. Nothing logged."}
          </p>
        ) : (
          <ul className="day-list">
            {picked.map((t) => (
              <li key={t}>
                <i className={`tab-dot t-${t}`} aria-hidden="true" />
                <span>{GOAL_TAB_LABEL[t]}</span>
                <Icon name="check" size={16} />
              </li>
            ))}
            {pickedAssess > 0 && (
              <li>
                <i className="tab-dot t-assess" aria-hidden="true" />
                <span>
                  Assessment{pickedAssess > 1 ? `s (${pickedAssess})` : ""}
                </span>
                <Icon name="check" size={16} />
              </li>
            )}
          </ul>
        )}
      </section>
    </div>
  );
}
