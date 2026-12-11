import { Logo } from "./Logo";
import { Icon } from "./Icon";
import { useEffect, useRef, useState } from "react";
import { dayKey, stations, moves, cue, warmups, DATA_KEY } from "./model";
import {
  CHECKLIST_KEY,
  DRIBBLING_CHECKLIST_KEY,
  SCORER_CHECKLIST_KEY,
  loadWorkout,
  saveWorkout,
  taskIds,
} from "./checklist";
import {
  scorerMinutes,
  scorerSections,
  scorerTaskIds,
  workoutIds,
  workoutMeta,
} from "./workouts";
import {
  DRIBBLING_VIDEO_CHANNEL,
  DRIBBLING_VIDEO_TITLE,
  DRIBBLING_VIDEO_URL,
  dribblingDrills,
  dribblingKeys,
  dribblingTaskIds,
  formatTime,
  videoLink,
} from "./dribbling";
import { useChecklist } from "./useChecklist";
import {
  STRETCHING_CHECKLIST_KEY,
  demoUrl,
  stretchingGroups,
  stretchingTaskIds,
} from "./stretching";
import DrillDemo from "./DrillDemo";
import TrackerView from "./TrackerView";
import LogView from "./LogView";
import {
  scopedKey,
  savePlayers,
  loadPlayers,
  type PlayersStore,
} from "./players";
import PlayerHome from "./PlayerHome";
const moveIds = ["crossover", "double-crossover", "in-and-out"];
const warmupIds = ["march", "lateral", "ankle", "squat", "dribble"];
function Task({
  id,
  title,
  hint,
  checked,
  onToggle,
}: {
  id: string;
  title: string;
  hint?: string;
  checked: boolean;
  onToggle: (id: string) => void;
}) {
  return (
    <label className={`task ${checked ? "checked" : ""}`}>
      <input
        type="checkbox"
        checked={checked}
        onChange={() => onToggle(id)}
        aria-label={title}
      />
      <span>
        <strong>{title}</strong>
        {hint && <small>{hint}</small>}
      </span>
    </label>
  );
}
function Closing({
  confirmMessage,
  onClear,
}: {
  confirmMessage: string;
  onClear: () => void;
}) {
  return (
    <section className="closing">
      <p>
        Stay comfortably low, keep eyes up, and push into the open lane with the
        ball controlled. Rest and drink water whenever needed. Stop for pain or
        dizziness; an adult or coach can help with form.
      </p>
      <button
        type="button"
        className="reset"
        onClick={() => {
          if (window.confirm(confirmMessage)) onClear();
        }}
      >
        Clear today’s checks
      </button>
      <small>No accounts. No tracking. Progress, not pressure.</small>
    </section>
  );
}
type PlayerProps = { playerId: string; playerName: string };
function FundamentalsView({ playerId, playerName }: PlayerProps) {
  const { data, blocked, notice, setNotice, toggle, clear } = useChecklist(
    scopedKey(CHECKLIST_KEY, playerId),
    taskIds,
    scopedKey(DATA_KEY, playerId),
    { playerId, tab: "fundamentals" },
  );
  const checked = taskIds.filter((id) => data.checks[id]).length;
  return (
    <div
      role="tabpanel"
      id="panel-fundamentals"
      aria-labelledby="tab-fundamentals"
    >
      <section className="intro">
        <div className="row">
          <span className="date">{data.date}</span>
          <span aria-live="polite" className="progress">
            {checked} / {taskIds.length} checked
          </span>
        </div>
        <h2>Make 5. Check it off.</h2>
        <p>
          Five total makes at each spot and on each side — not in a row. Take
          your time. Stop or stay closer whenever you need.
        </p>
        <p className="small">
          One page. Saved on this device. A fresh checklist each day.
        </p>
      </section>
      {blocked && (
        <div role="alert" className="notice">
          This device could not read or save the checklist. Existing data is
          left untouched. Your checks may not last after closing the app.
        </div>
      )}
      {notice && (
        <p role="status" className="notice">
          {notice}
        </p>
      )}
      <section className="card">
        <div className="section-head">
          <span className="step">1</span>
          <h2>Warm up</h2>
          <span className="tag">4½ min · easy</span>
        </div>
        <p className="muted">
          March or light jog 60 sec, lateral steps 45 sec, ankle rocks 45 sec,
          gentle squats 45 sec, easy dribble 75 sec. Comfortable movement only.
        </p>
        <Task
          id="warmup"
          title="Warm-up done"
          hint="Move gently. This is not a five-shot drill."
          checked={data.checks.warmup}
          onToggle={toggle}
        />
        <details className="demos">
          <summary>Show warm-up demos & tips</summary>
          {warmups.map(([title], i) => (
            <details className="warmup-demo" key={title}>
              <summary>{title}</summary>
              <DrillDemo id={`warmup-${warmupIds[i]}`} />
            </details>
          ))}
        </details>
      </section>
      <section className="card">
        <div className="section-head">
          <span className="step">2</span>
          <h2>Form shooting ladder</h2>
        </div>
        <p className="muted">
          Start close and move back only while your form feels comfortable.
        </p>
        <div>
          {stations.map((spot, i) => (
            <Task
              key={`s${i}`}
              id={`s${i}`}
              title={`${spot} · Make 5`}
              hint={
                i === 6
                  ? "Use the court’s marked free throw line."
                  : "From the rim · five total makes."
              }
              checked={data.checks[`s${i}`]}
              onToggle={toggle}
            />
          ))}
        </div>
        <details className="demos">
          <summary>Show shooting demo & tips</summary>
          <DrillDemo id="form-shot" />
        </details>
      </section>
      {(["layup", "pullup"] as const).map((type, section) => (
        <section className="training-section" key={type}>
          <div className="section-head group-title">
            <span className="step">{section + 3}</span>
            <h2>
              {type === "layup" ? "Moves → layups" : "Same moves → pull-ups"}
            </h2>
          </div>
          {moves.map((move, i) => (
            <article className="card" key={move}>
              <h3>
                {move} → {type === "layup" ? "layup" : "pull-up"}
              </h3>
              {(["right", "left"] as const).map((side) => (
                <Task
                  key={`${type}-${i}-${side}`}
                  id={`${type}-${i}-${side}`}
                  title={`${side === "right" ? "Right" : "Left"} side · Make 5`}
                  hint={
                    type === "layup"
                      ? `Finish ${side} hand · push off ${side === "right" ? "left" : "right"} foot.`
                      : "Stop balanced · use your normal shooting and guide hand."
                  }
                  checked={data.checks[`${type}-${i}-${side}`]}
                  onToggle={toggle}
                />
              ))}
              <details className="demos">
                <summary>Show {move.toLowerCase()} demos & tips</summary>
                <div className="paired-demos">
                  {(["right", "left"] as const).map((side) => (
                    <div key={side}>
                      <p className="hand-cue">
                        {cue(i, side, type === "pullup")}
                      </p>
                      <DrillDemo id={`${moveIds[i]}-${type}-${side}`} />
                    </div>
                  ))}
                </div>
              </details>
            </article>
          ))}
        </section>
      ))}
      <Closing
        confirmMessage={`Clear all of today’s Fundamentals checkboxes for ${playerName}? This only changes this device.`}
        onClear={() => {
          clear();
          setNotice("Today’s checklist is clear. Start whenever you’re ready.");
        }}
      />
    </div>
  );
}
function ScorerView({ playerId, playerName }: PlayerProps) {
  const { data, blocked, notice, setNotice, toggle, clear } = useChecklist(
    scopedKey(SCORER_CHECKLIST_KEY, playerId),
    scorerTaskIds,
    undefined,
    { playerId, tab: "scorer" },
  );
  const checked = scorerTaskIds.filter((id) => data.checks[id]).length;
  return (
    <div role="tabpanel" id="panel-scorer" aria-labelledby="tab-scorer">
      <section className="intro">
        <div className="row">
          <span className="date">{data.date}</span>
          <span aria-live="polite" className="progress">
            {checked} / {scorerTaskIds.length} checked
          </span>
        </div>
        <h2>45 minutes. Make 5.</h2>
        <p>
          Catch-and-shoot, catch-and-drive, three attacking dribbles, and three
          pull-up moves. Five total makes at each stop — not in a row. Take your
          time.
        </p>
        <p className="small">
          {scorerMinutes}-minute plan. Saved on this device. A fresh checklist
          each day.
        </p>
      </section>
      {blocked && (
        <div role="alert" className="notice">
          This device could not read or save the checklist. Existing data is
          left untouched. Your checks may not last after closing the app.
        </div>
      )}
      {notice && (
        <p role="status" className="notice">
          {notice}
        </p>
      )}
      {scorerSections.map((section) =>
        section.moves ? (
          <section className="training-section" key={section.title}>
            <div className="section-head group-title">
              <span className="step">{section.step}</span>
              <h2>{section.title}</h2>
              <span className="tag">{section.minutes} min</span>
            </div>
            <p className="muted section-intro">{section.intro}</p>
            {section.moves.map((move) => (
              <article className="card" key={move.name}>
                <h3>{move.name}</h3>
                {move.tasks.map((task) => (
                  <Task
                    key={task.id}
                    id={task.id}
                    title={task.title}
                    hint={task.hint}
                    checked={data.checks[task.id]}
                    onToggle={toggle}
                  />
                ))}
                {move.demoIds && (
                  <details className="demos">
                    <summary>
                      Show {move.name.toLowerCase()} demos & tips
                    </summary>
                    <div className="paired-demos">
                      {move.demoIds.map((id) => (
                        <DrillDemo key={id} id={id} />
                      ))}
                    </div>
                  </details>
                )}
              </article>
            ))}
          </section>
        ) : (
          <section className="card" key={section.title}>
            <div className="section-head">
              <span className="step">{section.step}</span>
              <h2>{section.title}</h2>
              <span className="tag">
                {section.tag ?? `${section.minutes} min`}
              </span>
            </div>
            <p className="muted">{section.intro}</p>
            {section.tasks?.map((task) => (
              <Task
                key={task.id}
                id={task.id}
                title={task.title}
                hint={task.hint}
                checked={data.checks[task.id]}
                onToggle={toggle}
              />
            ))}
            {section.demoIds && (
              <details className="demos">
                <summary>{section.demoSummary}</summary>
                {section.demoIds.map((id) => (
                  <DrillDemo key={id} id={id} />
                ))}
              </details>
            )}
          </section>
        ),
      )}
      <Closing
        confirmMessage={`Clear all of today’s 45-Min Scorer checkboxes for ${playerName}? This only changes this device.`}
        onClear={() => {
          clear();
          setNotice("Today’s checklist is clear. Start whenever you’re ready.");
        }}
      />
    </div>
  );
}
function DribblingView({ playerId, playerName }: PlayerProps) {
  const { data, blocked, notice, setNotice, toggle, clear } = useChecklist(
    scopedKey(DRIBBLING_CHECKLIST_KEY, playerId),
    dribblingTaskIds,
    undefined,
    { playerId, tab: "dribbling" },
  );
  const checked = dribblingTaskIds.filter((id) => data.checks[id]).length;
  return (
    <div role="tabpanel" id="panel-dribbling" aria-labelledby="tab-dribbling">
      <section className="intro">
        <div className="row">
          <span className="date">{data.date}</span>
          <span aria-live="polite" className="progress">
            {checked} / {dribblingTaskIds.length} checked
          </span>
        </div>
        <h2>5–10 minute ball handling.</h2>
        <p>
          Five drills and two bonus drills from a beginner workout: V dribble,
          pound series, figure 8, in-and-out, between the legs progression, then
          walking between the legs and walking behind the back.
        </p>
        <p className="small">
          Saved on this device. A fresh checklist each day.
        </p>
      </section>
      {blocked && (
        <div role="alert" className="notice">
          This device could not read or save the checklist. Existing data is
          left untouched. Your checks may not last after closing the app.
        </div>
      )}
      {notice && (
        <p role="status" className="notice">
          {notice}
        </p>
      )}
      <section className="card external-example video-source">
        <a
          href={DRIBBLING_VIDEO_URL}
          target="_blank"
          rel="noopener noreferrer"
          referrerPolicy="no-referrer"
        >
          Watch the full workout ↗
        </a>
        <small>
          Based on “{DRIBBLING_VIDEO_TITLE}” by {DRIBBLING_VIDEO_CHANNEL}. Opens
          YouTube; needs internet. Drills and order follow the video.
        </small>
      </section>
      <section className="card">
        <div className="section-head">
          <span className="step" aria-hidden="true">
            <Icon name="zap" size={16} />
          </span>
          <h2>Ball handling keys</h2>
        </div>
        <p className="muted">{dribblingKeys.text}</p>
        <div className="external-example">
          <a
            href={videoLink(dribblingKeys.start)}
            target="_blank"
            rel="noopener noreferrer"
            referrerPolicy="no-referrer"
          >
            Watch the keys · {formatTime(dribblingKeys.start)} ↗
          </a>
        </div>
      </section>
      {dribblingDrills.map((drill) => (
        <section className="card" key={drill.title}>
          <div className="section-head">
            <span className="step">{drill.step}</span>
            <h2>{drill.title}</h2>
            {drill.tag && <span className="tag">{drill.tag}</span>}
          </div>
          <p className="muted">{drill.intro}</p>
          {drill.tasks.map((task) => (
            <Task
              key={task.id}
              id={task.id}
              title={task.title}
              hint={task.hint}
              checked={data.checks[task.id]}
              onToggle={toggle}
            />
          ))}
          <div className="external-example">
            <a
              href={videoLink(drill.start)}
              target="_blank"
              rel="noopener noreferrer"
              referrerPolicy="no-referrer"
            >
              Watch this drill · {formatTime(drill.start)} ↗
            </a>
          </div>
        </section>
      ))}
      <Closing
        confirmMessage={`Clear all of today’s Dribbling checkboxes for ${playerName}? This only changes this device.`}
        onClear={() => {
          clear();
          setNotice("Today’s checklist is clear. Start whenever you’re ready.");
        }}
      />
    </div>
  );
}
function StretchingView({ playerId, playerName }: PlayerProps) {
  const { data, blocked, notice, setNotice, toggle, clear } = useChecklist(
    scopedKey(STRETCHING_CHECKLIST_KEY, playerId),
    stretchingTaskIds,
    undefined,
    { playerId, tab: "stretching" },
  );
  const checked = stretchingTaskIds.filter((id) => data.checks[id]).length;
  return (
    <div role="tabpanel" id="panel-stretching" aria-labelledby="tab-stretching">
      <section className="intro">
        <div className="row">
          <span className="date">{data.date}</span>
          <span aria-live="polite" className="progress">
            {checked} / {stretchingTaskIds.length} checked
          </span>
        </div>
        <h2>Injury-prevention routine.</h2>
        <p>
          Warm up before play, without then with a resistance band, and stretch
          after practice. About 15 minutes in all.
        </p>
        <p className="small">
          Saved on this device. A fresh checklist each day.
        </p>
      </section>
      {blocked && (
        <div role="alert" className="notice">
          This device could not read or save the checklist. Existing data is
          left untouched. Your checks may not last after closing the app.
        </div>
      )}
      {notice && (
        <p role="status" className="notice">
          {notice}
        </p>
      )}
      {stretchingGroups.map((group) => (
        <section className="stretch-group" key={group.title}>
          <div className="section-head group-title">
            <span className="step">{group.step}</span>
            <h2>{group.title}</h2>
            <span className="stretch-time">{group.time}</span>
          </div>
          <p className="muted">{group.intro}</p>
          {group.moves.map((move) => (
            <article className="card stretch-move" key={move.id}>
              <Task
                id={move.id}
                title={move.name}
                hint={move.amount}
                checked={data.checks[move.id]}
                onToggle={toggle}
              />
              <p className="tip">
                <strong>Tip:</strong> {move.tip}
              </p>
              <div className="external-example">
                <a
                  href={demoUrl(move.videoId)}
                  target="_blank"
                  rel="noopener noreferrer"
                  referrerPolicy="no-referrer"
                  aria-label={`Watch demo: ${move.name}${move.demoNote ? ` (${move.demoNote})` : ""}`}
                >
                  Watch demo{move.demoNote ? ` · ${move.demoNote}` : ""} ↗
                </a>
              </div>
            </article>
          ))}
        </section>
      ))}
      <Closing
        confirmMessage={`Clear all of today’s Stretching checkboxes for ${playerName}? This only changes this device.`}
        onClear={() => {
          clear();
          setNotice("Today’s checklist is clear. Start whenever you’re ready.");
        }}
      />
    </div>
  );
}
export default function App() {
  const [workout, setWorkout] = useState(loadWorkout);
  const [store, setStore] = useState<PlayersStore>(loadPlayers);
  const [activeId, setActiveId] = useState<string | null>(null);
  useEffect(() => {
    saveWorkout(workout);
  }, [workout]);
  const player = store.players.find((p) => p.id === activeId) ?? null;
  // Always the latest saved player list. PIN screens save a PIN and then open
  // the player in the same step, so merging onto a stale copy would lose it.
  const storeRef = useRef(store);
  function change(next: PlayersStore) {
    storeRef.current = next;
    savePlayers(next);
    setStore(next);
    if (activeId && !next.players.some((p) => p.id === activeId))
      setActiveId(null);
  }
  function start(id: string, base?: PlayersStore) {
    change({ ...(base ?? storeRef.current), lastId: id });
    setActiveId(id);
    window.scrollTo(0, 0);
  }
  return (
    <>
      <header>
        <div className="brand">
          <Logo size={46} className="brand-mark" />
          <div>
            <h1>Mamba Mentality</h1>
            <p>
              {player
                ? workoutMeta[workout].subtitle
                : "Progress, not pressure."}
            </p>
          </div>
          {player && (
            <button
              type="button"
              className="player-chip"
              aria-label={`Training as ${player.name}. Switch player`}
              onClick={() => {
                setActiveId(null);
                window.scrollTo(0, 0);
              }}
            >
              <span>{player.name}</span>
              <small>Switch</small>
            </button>
          )}
        </div>
        {player && (
          <div
            className="workout-switch"
            role="tablist"
            aria-label="Choose a workout"
          >
            {workoutIds.map((id) => (
              <button
                key={id}
                type="button"
                role="tab"
                id={`tab-${id}`}
                aria-selected={workout === id}
                aria-controls={`panel-${id}`}
                onClick={() => setWorkout(id)}
              >
                {workoutMeta[id].label}
              </button>
            ))}
          </div>
        )}
      </header>
      <main key={player?.id ?? "home"}>
        {!player ? (
          <PlayerHome store={store} onChange={change} onStart={start} />
        ) : workout === "fundamentals" ? (
          <FundamentalsView playerId={player.id} playerName={player.name} />
        ) : workout === "scorer" ? (
          <ScorerView playerId={player.id} playerName={player.name} />
        ) : workout === "dribbling" ? (
          <DribblingView playerId={player.id} playerName={player.name} />
        ) : workout === "stretching" ? (
          <StretchingView playerId={player.id} playerName={player.name} />
        ) : workout === "log" ? (
          <LogView playerId={player.id} playerName={player.name} />
        ) : (
          <TrackerView playerId={player.id} />
        )}
      </main>
    </>
  );
}
