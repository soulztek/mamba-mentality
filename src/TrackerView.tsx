import { useEffect, useMemo, useRef, useState } from "react";
import { dayKey } from "./model";
import { scopedKey } from "./players";
import {
  MAX_SECONDS,
  buildMonth,
  clampShotText,
  cleanSecondsText,
  compareEntries,
  entryLabels,
  formatDate,
  formatSeconds,
  formatShortDate,
  formatStopwatch,
  isRealDate,
  loadTracker,
  monthLabel,
  newEntryId,
  parseSeconds,
  personalBests,
  saveTracker,
  sortEntries,
  spotDiffText,
  spotIds,
  spots,
  sprintDiffText,
  sprintIds,
  sprints,
  stopwatchZero,
  swElapsed,
  swStart,
  swStop,
  totals,
  TRACKER_KEY,
  type SpotId,
  type SprintId,
  type Stopwatch,
  type TrackerEntry,
} from "./tracker";

const clock = () => performance.now();

type FormState = {
  date: string;
  shots: Record<SpotId, string>;
  sprints: Record<SprintId, string>;
};
function emptyForm(date = dayKey()): FormState {
  return {
    date,
    shots: Object.fromEntries(spotIds.map((id) => [id, ""])) as Record<
      SpotId,
      string
    >,
    sprints: Object.fromEntries(sprintIds.map((id) => [id, ""])) as Record<
      SprintId,
      string
    >,
  };
}
function formFromEntry(e: TrackerEntry): FormState {
  const f = emptyForm(e.date);
  for (const id of spotIds)
    if (e.shots[id] !== undefined) f.shots[id] = String(e.shots[id]);
  for (const id of sprintIds)
    if (e.sprints[id] !== undefined) f.sprints[id] = String(e.sprints[id]);
  return f;
}
function totalText(e: Pick<TrackerEntry, "shots">): string {
  const t = totals(e);
  return t.spots ? `${t.made} / ${t.attempted} (${t.pct}%)` : "No shots logged";
}

function StopwatchPanel({
  onUse,
}: {
  onUse: (id: SprintId, seconds: string) => void;
}) {
  const [sw, setSw] = useState<Stopwatch>(stopwatchZero);
  const [, tick] = useState(0);
  const running = sw.startedAt !== null;
  useEffect(() => {
    if (!running) return;
    // The display re-reads the clock; elapsed time never depends on tick count.
    const id = window.setInterval(() => tick((n) => n + 1), 100);
    return () => clearInterval(id);
  }, [running]);
  const ms = swElapsed(sw, clock());
  const stopped = !running && ms > 0;
  return (
    <div className="stopwatch" aria-label="Stopwatch">
      <output className="sw-time" role="timer" aria-live="off">
        {formatStopwatch(ms)}
        <span>sec</span>
      </output>
      <div className="sw-buttons">
        {!running ? (
          <button
            type="button"
            className="primary"
            onClick={() => setSw((s) => swStart(s, clock()))}
          >
            {stopped ? "Resume" : "Start"}
          </button>
        ) : (
          <button
            type="button"
            className="primary stop"
            onClick={() => setSw((s) => swStop(s, clock()))}
          >
            Stop
          </button>
        )}
        <button
          type="button"
          className="ghost"
          disabled={ms === 0}
          onClick={() => setSw(stopwatchZero)}
        >
          Reset
        </button>
      </div>
      {stopped && (
        <div className="sw-use">
          {sprints.map((s) => (
            <button
              key={s.id}
              type="button"
              className="ghost"
              onClick={() => onUse(s.id, formatStopwatch(ms))}
            >
              Use for {s.id === "fullCourt" ? "Full Court" : "Suicide"}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Calendar({
  entries,
  selected,
  onSelect,
}: {
  entries: TrackerEntry[];
  selected: string | null;
  onSelect: (date: string) => void;
}) {
  const today = dayKey();
  const [view, setView] = useState(() => {
    const [y, m] = today.split("-").map(Number);
    return { y, m: m - 1 };
  });
  const cells = useMemo(
    () => buildMonth(view.y, view.m, entries, today),
    [view, entries, today],
  );
  const [ty, tm] = today.split("-").map(Number);
  const atCurrent = view.y === ty && view.m === tm - 1;
  function shift(delta: number) {
    const d = new Date(view.y, view.m + delta, 1);
    setView({ y: d.getFullYear(), m: d.getMonth() });
  }
  return (
    <section className="card calendar" aria-label="Calendar">
      <div className="cal-head">
        <button
          type="button"
          className="ghost icon"
          aria-label="Previous month"
          onClick={() => shift(-1)}
        >
          ‹
        </button>
        <h2 aria-live="polite">{monthLabel(view.y, view.m)}</h2>
        <button
          type="button"
          className="ghost icon"
          aria-label="Next month"
          disabled={atCurrent}
          onClick={() => shift(1)}
        >
          ›
        </button>
      </div>
      <div
        className="cal-grid"
        role="grid"
        aria-label={monthLabel(view.y, view.m)}
      >
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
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
              className={`cal-day ${c.count ? "has" : ""} ${c.isToday ? "today" : ""} ${selected === c.date ? "sel" : ""}`}
              aria-label={`${formatDate(c.date)}${c.count ? `, ${c.count} ${c.count === 1 ? "entry" : "entries"}` : ""}`}
              aria-pressed={selected === c.date}
              onClick={() => onSelect(c.date)}
            >
              {c.day}
              {c.count > 0 && <i aria-hidden="true" />}
            </button>
          ) : (
            <span key={`pad-${i}`} />
          ),
        )}
      </div>
      <p className="muted small-print">Dots mark days with saved practice.</p>
    </section>
  );
}

function Compare({ entries }: { entries: TrackerEntry[] }) {
  const sorted = useMemo(() => sortEntries(entries), [entries]);
  const labels = useMemo(() => entryLabels(entries), [entries]);
  const [picked, setPicked] = useState<{ a?: string; b?: string }>({});
  const ids = new Set(sorted.map((e) => e.id));
  const bId = picked.b && ids.has(picked.b) ? picked.b : sorted[0]?.id;
  const aId = picked.a && ids.has(picked.a) ? picked.a : sorted[1]?.id;
  const a = sorted.find((e) => e.id === aId);
  const b = sorted.find((e) => e.id === bId);
  if (sorted.length < 2)
    return (
      <section className="card" aria-label="Compare">
        <h2>Compare</h2>
        <p className="muted">
          Save two practices and you can compare them side by side here.
        </p>
      </section>
    );
  const cmp = a && b && a.id !== b.id ? compareEntries(a, b) : null;
  const cls = (d: number | null) =>
    d === null ? "" : d > 0 ? "up" : d < 0 ? "down" : "same";
  return (
    <section className="card compare" aria-label="Compare">
      <h2>Compare</h2>
      <div className="pickers">
        <label>
          <span>Before</span>
          <select
            value={aId}
            onChange={(e) => setPicked((p) => ({ ...p, a: e.target.value }))}
          >
            {sorted.map((e) => (
              <option key={e.id} value={e.id}>
                {labels.get(e.id)}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>After</span>
          <select
            value={bId}
            onChange={(e) => setPicked((p) => ({ ...p, b: e.target.value }))}
          >
            {sorted.map((e) => (
              <option key={e.id} value={e.id}>
                {labels.get(e.id)}
              </option>
            ))}
          </select>
        </label>
      </div>
      {!cmp ? (
        <p role="status" className="notice">
          Pick two different practices to compare.
        </p>
      ) : (
        <>
          <div className="cmp-total" data-testid="cmp-total">
            <div>
              <small>Total shots</small>
              <strong>
                {cmp.totalA.spots
                  ? `${cmp.totalA.made}/${cmp.totalA.attempted} (${cmp.totalA.pct}%)`
                  : "—"}{" "}
                →{" "}
                {cmp.totalB.spots
                  ? `${cmp.totalB.made}/${cmp.totalB.attempted} (${cmp.totalB.pct}%)`
                  : "—"}
              </strong>
            </div>
            {cmp.totalA.spots > 0 && cmp.totalB.spots > 0 && (
              <span className={`delta ${cls(cmp.pctDelta)}`}>
                {cmp.pctDelta > 0 ? "+" : cmp.pctDelta < 0 ? "−" : "±"}
                {Math.abs(cmp.pctDelta)} pts
              </span>
            )}
          </div>
          {!cmp.sameSpots && (
            <p className="muted small-print">
              Different spots were logged, so check each spot below.
            </p>
          )}
          <ul className="cmp-list">
            {cmp.spots.map((d) => (
              <li key={d.id} className={cls(d.delta)}>
                <span>{d.label}</span>
                <strong>{spotDiffText(d)}</strong>
              </li>
            ))}
          </ul>
          <ul className="cmp-list sprint">
            {cmp.sprints.map((d) => (
              <li
                key={d.id}
                className={
                  d.verdict === "faster"
                    ? "up"
                    : d.verdict === "slower"
                      ? "down"
                      : "same"
                }
              >
                <span>{d.label}</span>
                <strong>{sprintDiffText(d)}</strong>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

export default function TrackerView({ playerId }: { playerId: string }) {
  const storageKey = scopedKey(TRACKER_KEY, playerId);
  const [initial] = useState(() => loadTracker(storageKey));
  const [entries, setEntries] = useState<TrackerEntry[]>(initial.entries);
  const [corrupt, setCorrupt] = useState(initial.corrupt);
  const [saveFailed, setSaveFailed] = useState(false);
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState<FormState>(() => emptyForm());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const formRef = useRef<HTMLElement>(null);
  const sorted = useMemo(() => sortEntries(entries), [entries]);
  const bests = useMemo(() => personalBests(entries), [entries]);
  const labels = useMemo(() => entryLabels(entries), [entries]);

  function persist(next: TrackerEntry[]) {
    setEntries(next);
    setSaveFailed(!saveTracker(next, storageKey));
  }
  function scrollToForm() {
    window.setTimeout(
      () =>
        formRef.current?.scrollIntoView?.({
          behavior: "smooth",
          block: "start",
        }),
      0,
    );
  }
  function setShot(id: SpotId, value: string) {
    setForm((f) => ({ ...f, shots: { ...f.shots, [id]: value } }));
  }
  function stepShot(id: SpotId, dir: 1 | -1) {
    setForm((f) => {
      const cur = f.shots[id];
      let next: string;
      if (cur === "") next = dir === 1 ? "1" : "";
      else {
        const n = Number(cur) + dir;
        next = n < 0 ? "" : String(Math.min(10, n));
      }
      return { ...f, shots: { ...f.shots, [id]: next } };
    });
  }
  function setSprint(id: SprintId, value: string) {
    setForm((f) => ({ ...f, sprints: { ...f.sprints, [id]: value } }));
  }
  function startLogging(date: string) {
    setEditingId(null);
    setErrors([]);
    setForm(emptyForm(date));
    setNotice("");
    scrollToForm();
  }
  function edit(e: TrackerEntry) {
    setEditingId(e.id);
    setForm(formFromEntry(e));
    setErrors([]);
    setNotice("");
    scrollToForm();
  }
  function cancel() {
    setEditingId(null);
    setForm(emptyForm());
    setErrors([]);
  }
  function remove(e: TrackerEntry) {
    if (
      !window.confirm(
        `Delete the entry for ${formatDate(e.date)}? This can’t be undone.`,
      )
    )
      return;
    persist(entries.filter((x) => x.id !== e.id));
    if (editingId === e.id) cancel();
    setNotice("Entry deleted.");
  }
  function save(ev: React.FormEvent) {
    ev.preventDefault();
    const problems: string[] = [];
    if (!isRealDate(form.date)) problems.push("Pick a valid date.");
    else if (form.date > dayKey())
      problems.push("Pick today or an earlier date.");
    const shots: TrackerEntry["shots"] = {};
    for (const id of spotIds) {
      const raw = form.shots[id];
      if (raw !== "")
        shots[id] = Math.min(10, Math.max(0, Math.floor(Number(raw)) || 0));
    }
    const sp: TrackerEntry["sprints"] = {};
    for (const s of sprints) {
      try {
        const n = parseSeconds(form.sprints[s.id]);
        if (n !== null) sp[s.id] = n;
      } catch {
        problems.push(
          `${s.label}: enter seconds above 0 and up to ${MAX_SECONDS}, like 6.4.`,
        );
      }
    }
    if (
      !problems.length &&
      Object.keys(shots).length === 0 &&
      Object.keys(sp).length === 0
    )
      problems.push("Add at least one spot or one time.");
    setErrors(problems);
    if (problems.length) return;
    const existing = entries.find((x) => x.id === editingId);
    const entry: TrackerEntry = {
      id: existing?.id ?? newEntryId(),
      date: form.date,
      shots,
      sprints: sp,
      savedAt: existing?.savedAt ?? Date.now(),
    };
    persist(
      existing
        ? entries.map((x) => (x.id === existing.id ? entry : x))
        : [...entries, entry],
    );
    setNotice(
      existing
        ? "Changes saved."
        : `Saved for ${formatDate(entry.date)}. Nice work!`,
    );
    setEditingId(null);
    setForm(emptyForm());
    setSelectedDate(entry.date);
  }

  const live = totals({
    shots: Object.fromEntries(
      spotIds
        .filter((id) => form.shots[id] !== "")
        .map((id) => [id, Number(form.shots[id])]),
    ),
  });
  const dayEntries = selectedDate
    ? sorted.filter((e) => e.date === selectedDate)
    : [];

  if (corrupt)
    return (
      <div role="tabpanel" id="panel-tracker" aria-labelledby="tab-tracker">
        <div role="alert" className="notice">
          The saved tracker on this device couldn’t be read, so it was left
          untouched.
          <button
            type="button"
            className="ghost"
            onClick={() => {
              if (
                window.confirm(
                  "Start a fresh tracker? This removes the unreadable tracker data on this device.",
                )
              ) {
                try {
                  localStorage.removeItem(storageKey);
                } catch {
                  /* ignore */
                }
                setCorrupt(false);
              }
            }}
          >
            Start a fresh tracker
          </button>
        </div>
      </div>
    );

  return (
    <div
      role="tabpanel"
      id="panel-tracker"
      aria-labelledby="tab-tracker"
      className="tracker"
    >
      <section className="intro">
        <h2>Assessments</h2>
        <p>
          Shot &amp; speed check-ins: log how many you make out of 10, plus your
          sprint times. Compare days to see how you’re growing.
        </p>
        <p className="small">
          Saved only on this device. No accounts. No tracking.
        </p>
      </section>

      {saveFailed && (
        <div role="alert" className="notice">
          This device couldn’t save the tracker. Entries may not last after
          closing the app.
        </div>
      )}
      {notice && (
        <p role="status" className="notice good">
          {notice}
        </p>
      )}

      {bests.sessions > 0 && (
        <section className="bests" aria-label="Personal bests">
          <div>
            <small>Best day</small>
            <strong>{bests.bestDay ? `${bests.bestDay.pct}%` : "—"}</strong>
            <span>
              {bests.bestDay
                ? `${bests.bestDay.made}/${bests.bestDay.attempted} · ${formatShortDate(bests.bestDay.date)}`
                : "Log 3+ spots"}
            </span>
          </div>
          <div>
            <small>Best spot</small>
            <strong>
              {bests.bestSpot ? `${bests.bestSpot.made}/10` : "—"}
            </strong>
            <span>
              {bests.bestSpot
                ? spots.find((s) => s.id === bests.bestSpot!.id)!.label
                : ""}
            </span>
          </div>
          <div>
            <small>Full court</small>
            <strong>
              {bests.fullCourt ? formatSeconds(bests.fullCourt.seconds) : "—"}
            </strong>
            <span>
              {bests.fullCourt
                ? formatShortDate(bests.fullCourt.date)
                : "fastest"}
            </span>
          </div>
          <div>
            <small>Suicide</small>
            <strong>
              {bests.suicide ? formatSeconds(bests.suicide.seconds) : "—"}
            </strong>
            <span>
              {bests.suicide ? formatShortDate(bests.suicide.date) : "fastest"}
            </span>
          </div>
        </section>
      )}

      <section className="card" aria-labelledby="log-title" ref={formRef}>
        <h2 id="log-title">{editingId ? "Edit entry" : "Log practice"}</h2>
        <form onSubmit={save} noValidate className="log-form">
          <label className="date-field">
            <span>Date</span>
            <input
              type="date"
              value={form.date}
              max={dayKey()}
              onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
            />
          </label>

          <h3>Shots made out of 10</h3>
          <p className="muted small-print">Skip any spot you didn’t shoot.</p>
          <div className="spot-list">
            {spots.map((s) => (
              <div className="spot-row" key={s.id}>
                <span className="spot-name" id={`spot-${s.id}`}>
                  {s.label}
                </span>
                <div className="stepper">
                  <button
                    type="button"
                    className="ghost icon"
                    aria-label={`Fewer makes, ${s.label}`}
                    disabled={form.shots[s.id] === ""}
                    onClick={() => stepShot(s.id, -1)}
                  >
                    –
                  </button>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="–"
                    aria-label={`${s.label} makes out of 10`}
                    value={form.shots[s.id]}
                    onChange={(e) =>
                      setShot(s.id, clampShotText(e.target.value))
                    }
                  />
                  <button
                    type="button"
                    className="ghost icon"
                    aria-label={`More makes, ${s.label}`}
                    disabled={form.shots[s.id] === "10"}
                    onClick={() => stepShot(s.id, 1)}
                  >
                    +
                  </button>
                  <span className="of">/10</span>
                </div>
              </div>
            ))}
          </div>
          <p className="live-total" aria-live="polite">
            {live.spots
              ? `${live.spots} ${live.spots === 1 ? "spot" : "spots"} · ${live.made} / ${live.attempted} (${live.pct}%)`
              : "No spots logged yet"}
          </p>

          <h3>Sprint times</h3>
          <StopwatchPanel onUse={(id, secs) => setSprint(id, secs)} />
          <div className="sprint-rows">
            {sprints.map((s) => (
              <label className="sprint-row" key={s.id}>
                <span>{s.label}</span>
                <span className="sec-input">
                  <input
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="0.0"
                    aria-label={`${s.label} seconds`}
                    value={form.sprints[s.id]}
                    onChange={(e) =>
                      setSprint(s.id, cleanSecondsText(e.target.value))
                    }
                  />
                  <em>sec</em>
                </span>
              </label>
            ))}
          </div>

          {errors.length > 0 && (
            <ul role="alert" className="notice errors">
              {errors.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          )}
          <div className="form-actions">
            <button type="submit" className="primary">
              {editingId ? "Save changes" : "Save"}
            </button>
            {editingId && (
              <button type="button" className="ghost" onClick={cancel}>
                Cancel
              </button>
            )}
          </div>
        </form>
      </section>

      <Calendar
        entries={entries}
        selected={selectedDate}
        onSelect={setSelectedDate}
      />
      {selectedDate && (
        <section className="card day-panel" aria-label="Selected day">
          <h3>{formatDate(selectedDate)}</h3>
          {dayEntries.length === 0 ? (
            <p className="muted">Nothing logged on this day.</p>
          ) : (
            dayEntries.map((e) => (
              <div className="day-entry" key={e.id}>
                <span>{totalText(e)}</span>
                <button type="button" className="ghost" onClick={() => edit(e)}>
                  Open
                </button>
              </div>
            ))
          )}
          <button
            type="button"
            className="ghost"
            onClick={() => startLogging(selectedDate)}
          >
            {dayEntries.length ? "Log another for this day" : "Log this day"}
          </button>
        </section>
      )}

      <Compare entries={entries} />

      <section aria-label="History" className="history">
        <h2>History</h2>
        {sorted.length === 0 && (
          <p className="muted">
            Nothing saved yet. Your first entry will show up here.
          </p>
        )}
        {sorted.map((e) => (
          <article
            className="card entry"
            key={e.id}
            aria-label={`Entry ${labels.get(e.id)}`}
          >
            <div className="entry-head">
              <h3>{formatDate(e.date)}</h3>
              <strong className="entry-total">{totalText(e)}</strong>
            </div>
            {Object.keys(e.sprints).length > 0 && (
              <p className="entry-sprints">
                {sprints
                  .filter((s) => e.sprints[s.id] !== undefined)
                  .map(
                    (s) =>
                      `${s.id === "fullCourt" ? "Full court" : "Suicide"} ${formatSeconds(e.sprints[s.id]!)}`,
                  )
                  .join(" · ")}
              </p>
            )}
            <details className="demos">
              <summary>Show all 11 spots</summary>
              <ul className="breakdown">
                {spots.map((s) => (
                  <li key={s.id}>
                    <span>{s.label}</span>
                    <strong>
                      {e.shots[s.id] === undefined
                        ? "—"
                        : `${e.shots[s.id]}/10`}
                    </strong>
                  </li>
                ))}
              </ul>
            </details>
            <div className="entry-actions">
              <button type="button" className="ghost" onClick={() => edit(e)}>
                Edit
              </button>
              <button
                type="button"
                className="ghost danger"
                onClick={() => remove(e)}
              >
                Delete
              </button>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
