import { Logo } from "./Logo";
import { Icon } from "./Icon";
import { useEffect, useMemo, useRef, useState } from "react";
import { WeekGoalCard } from "./LogView";
import {
  GOAL_TABS,
  GOAL_TAB_LABEL,
  MAX_TARGET,
  loadActivity,
  loadTargets,
  saveTargets,
  type Targets,
} from "./activity";
import PinField from "./PinField";
import {
  PIN_NOTE,
  checkPin,
  isValidPin,
  makePinRecord,
  secondsLeft,
  type PinRecord,
} from "./pin";
import { quotes, quoteForDay } from "./quotes";
import {
  MAX_NAME,
  addPlayer,
  applyImport,
  buildExport,
  cleanName,
  exportFileName,
  nameError,
  parseExport,
  removePlayer,
  renamePlayer,
  setPlayerPin,
  updatePlayerPin,
  MAX_IMPORT_BYTES,
  type PlayersStore,
} from "./players";

type Action = "open" | "rename" | "export" | "delete";
type Gate =
  | { kind: "new"; name: string }
  | { kind: "unlock"; id: string; then: Action }
  | { kind: "create"; id: string; then: Action }
  | { kind: "forgot"; id: string }
  | { kind: "resetNew"; id: string }
  | { kind: "exportAll"; index: number }
  | { kind: "parent"; mode: "set" | "change" | "remove" }
  | { kind: "goals"; id: string };

const LOCK_NOTE = <small className="pin-note">{PIN_NOTE}</small>;

async function saveJson(name: string, json: string): Promise<void> {
  const file = new File([json], name, { type: "application/json" });
  const nav = navigator as Navigator & {
    canShare?: (d: ShareData) => boolean;
  };
  // Phones can hand the file to Files, Messages or AirDrop; computers just download it.
  if (
    nav.canShare?.({ files: [file] }) &&
    /Mobi|Android/i.test(navigator.userAgent)
  ) {
    try {
      await navigator.share({ files: [file], title: "Mamba Mentality logs" });
      return;
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return;
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export default function PlayerHome({
  store,
  onChange,
  onStart,
}: {
  store: PlayersStore;
  onChange: (next: PlayersStore) => void;
  onStart: (id: string, base?: PlayersStore) => void;
}) {
  const quote = quoteForDay();
  const [adding, setAdding] = useState(store.players.length === 0);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [renameError, setRenameError] = useState("");
  const [message, setMessage] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  /** Keeps the Manage section open when a PIN screen comes and goes. */
  const [manageOpen, setManageOpen] = useState(false);
  /** Player whose weekly goal is being edited, with the draft targets. */
  const [goalsFor, setGoalsFor] = useState<string | null>(null);
  const [goalDraft, setGoalDraft] = useState<Targets | null>(null);
  /** Bumped when logs or goals change so the weekly card re-reads them. */
  const [rev, setRev] = useState(0);
  /** The PIN screen currently shown instead of the picker, if any. */
  const [gate, setGate] = useState<Gate | null>(null);

  function update(next: PlayersStore) {
    onChange(next);
  }
  const weekPlayer = store.players.find((p) => p.id === store.lastId) ?? null;
  const weekData = useMemo(
    () =>
      weekPlayer
        ? { days: loadActivity(weekPlayer.id).days, targets: loadTargets(weekPlayer.id) }
        : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [weekPlayer?.id, rev],
  );
  function openGoals(id: string) {
    setGoalsFor(id);
    setGoalDraft(loadTargets(id));
    setMessage("");
  }
  function saveGoals(e: React.FormEvent) {
    e.preventDefault();
    if (!goalsFor || !goalDraft) return;
    const p = store.players.find((x) => x.id === goalsFor);
    if (saveTargets(goalsFor, goalDraft)) {
      setMessage(`Weekly goal saved for ${p?.name ?? "this player"}.`);
      setRev((n) => n + 1);
    } else setMessage("Couldn’t save the weekly goal on this device.");
    setGoalsFor(null);
    setGoalDraft(null);
  }

  function submitAdd(e: React.FormEvent) {
    e.preventDefault();
    const problem = nameError(draft, store.players);
    if (problem) return setError(problem);
    setGate({ kind: "new", name: cleanName(draft) });
  }
  function submitRename(e: React.FormEvent) {
    e.preventDefault();
    if (!renamingId) return;
    const problem = nameError(renameDraft, store.players, renamingId);
    if (problem) return setRenameError(problem);
    onChange(renamePlayer(store, renamingId, renameDraft));
    setMessage(`Renamed to ${cleanName(renameDraft)}.`);
    setRenamingId(null);
  }
  async function exportLogs(ids: string[]) {
    const file = buildExport(store, ids);
    try {
      await saveJson(exportFileName(store, ids), JSON.stringify(file, null, 2));
      setMessage(
        "Logs file ready. Keep it somewhere safe or send it to your other phone.",
      );
    } catch {
      setMessage("Couldn’t create the logs file on this device.");
    }
  }
  async function importLogs(file: File | undefined) {
    if (!file) return;
    try {
      if (file.size > MAX_IMPORT_BYTES)
        throw new Error("That file is too large.");
      const result = applyImport(store, parseExport(await file.text()));
      onChange(result.store);
      setRev((n) => n + 1);
      const parts = [
        result.added.length && `Added ${result.added.join(", ")}`,
        result.merged.length && `Merged into ${result.merged.join(", ")}`,
        result.skipped.length && `Skipped ${result.skipped.join(", ")}`,
      ].filter(Boolean);
      setMessage(
        `${parts.join(". ") || "Nothing new to add"}. ${result.entries} assessment ${result.entries === 1 ? "entry" : "entries"} and ${result.days} workout ${result.days === 1 ? "day" : "days"} imported.`,
      );
    } catch (e) {
      setMessage(
        e instanceof Error
          ? `${e.message} Nothing was changed.`
          : "Nothing was changed.",
      );
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function doDelete(id: string) {
    const p = store.players.find((x) => x.id === id);
    if (!p) return;
    if (
      window.confirm(
        `Delete ${p.name} and all of ${p.name}’s logs on this phone? This can’t be undone. Export first if you want a backup.`,
      )
    ) {
      onChange(removePlayer(store, id));
      setMessage(`${p.name} was deleted.`);
    }
  }
  function afterUnlock(id: string, then: Action) {
    setGate(null);
    if (then === "open") onStart(id);
    else if (then === "rename") {
      const p = store.players.find((x) => x.id === id);
      setRenamingId(id);
      setRenameDraft(p?.name ?? "");
      setRenameError("");
    } else if (then === "export") void exportLogs([id]);
    else doDelete(id);
  }

  if (gate)
    return (
      <div className="home">
        <PinGate
          gate={gate}
          store={store}
          onGate={setGate}
          onStore={update}
          onDone={afterUnlock}
          onAdded={(next, id) => {
            setGate(null);
            onStart(id, next);
          }}
          onExportAll={() => {
            setGate(null);
            void exportLogs(store.players.map((p) => p.id));
          }}
          onMessage={setMessage}
          onDelete={doDelete}
          onGoals={(id) => {
            setGate(null);
            openGoals(id);
          }}
        />
        <p className="fine">
          No accounts. No tracking. Progress, not pressure.
        </p>
      </div>
    );

  return (
    <div className="home" role="region" aria-label="Welcome">
      <figure className="quote-card">
        <Logo size={64} tile={false} className="hero-mark" />
        <blockquote>
          <p>“{quote.text}”</p>
        </blockquote>
        <figcaption>— {quote.attribution}</figcaption>
      </figure>

      {weekPlayer && weekData && (
        <WeekGoalCard
          days={weekData.days}
          targets={weekData.targets}
          title={`${weekPlayer.name}’s week`}
        />
      )}

      <section className="card picker" aria-labelledby="who-title">
        <h2 id="who-title">Who’s training?</h2>
        {store.players.length > 0 && (
          <ul className="player-list">
            {store.players.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  className={`player-btn ${store.lastId === p.id ? "last" : ""}`}
                  onClick={() =>
                    setGate(
                      p.pin
                        ? { kind: "unlock", id: p.id, then: "open" }
                        : { kind: "create", id: p.id, then: "open" },
                    )
                  }
                >
                  <span>{p.name}</span>
                  {store.lastId === p.id && <small>Last trained</small>}
                </button>
              </li>
            ))}
          </ul>
        )}
        {adding ? (
          <form className="add-form" onSubmit={submitAdd} noValidate>
            <label htmlFor="new-player">First name or nickname</label>
            <input
              id="new-player"
              value={draft}
              maxLength={MAX_NAME}
              autoComplete="off"
              autoCapitalize="words"
              autoFocus={store.players.length > 0}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "new-player-error" : undefined}
              onChange={(e) => {
                setDraft(e.target.value);
                setError("");
              }}
            />
            {error && (
              <p id="new-player-error" role="alert" className="field-error">
                {error}
              </p>
            )}
            <div className="row-actions">
              <button type="submit" className="solid">
                Next: choose a PIN
              </button>
              {store.players.length > 0 && (
                <button
                  type="button"
                  className="soft"
                  onClick={() => {
                    setAdding(false);
                    setDraft("");
                    setError("");
                  }}
                >
                  Cancel
                </button>
              )}
            </div>
            <small>
              Just a first name or nickname. Saved only on this phone.
            </small>
          </form>
        ) : (
          <button
            type="button"
            className="soft add"
            onClick={() => setAdding(true)}
          >
            + Add player
          </button>
        )}
      </section>

      <details
        className="card manage"
        open={manageOpen}
        onToggle={(e) => setManageOpen(e.currentTarget.open)}
      >
        <summary>Manage players &amp; logs</summary>
        <p className="muted">
          Everything is saved only on this phone. To use the logs on another
          phone, export them here, then import the file there.
        </p>
        {store.players.length > 0 && (
          <ul className="manage-list">
            {store.players.map((p) => (
              <li key={p.id}>
                {renamingId === p.id ? (
                  <form className="add-form" onSubmit={submitRename} noValidate>
                    <label htmlFor={`rename-${p.id}`}>
                      New name for {p.name}
                    </label>
                    <input
                      id={`rename-${p.id}`}
                      value={renameDraft}
                      maxLength={MAX_NAME}
                      autoComplete="off"
                      onChange={(e) => {
                        setRenameDraft(e.target.value);
                        setRenameError("");
                      }}
                    />
                    {renameError && (
                      <p role="alert" className="field-error">
                        {renameError}
                      </p>
                    )}
                    <div className="row-actions">
                      <button type="submit" className="solid">
                        Save name
                      </button>
                      <button
                        type="button"
                        className="soft"
                        onClick={() => setRenamingId(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : goalsFor === p.id && goalDraft ? (
                  <form className="add-form goal-edit" onSubmit={saveGoals}>
                    <strong>Weekly goal for {p.name}</strong>
                    <p className="muted">
                      How many days a week for each tab (0 to {MAX_TARGET}).
                      Use 0 to leave a tab out.
                    </p>
                    {GOAL_TABS.map((t) => (
                      <div className="goal-step" key={t}>
                        <span id={`goal-${t}`}>{GOAL_TAB_LABEL[t]}</span>
                        <div className="goal-stepper" role="group" aria-labelledby={`goal-${t}`}>
                          <button
                            type="button"
                            className="soft"
                            aria-label={`Fewer days for ${GOAL_TAB_LABEL[t]}`}
                            disabled={goalDraft[t] <= 0}
                            onClick={() =>
                              setGoalDraft({ ...goalDraft, [t]: goalDraft[t] - 1 })
                            }
                          >
                            −
                          </button>
                          <output aria-label={`${GOAL_TAB_LABEL[t]} days per week`}>
                            {goalDraft[t]}
                          </output>
                          <button
                            type="button"
                            className="soft"
                            aria-label={`More days for ${GOAL_TAB_LABEL[t]}`}
                            disabled={goalDraft[t] >= MAX_TARGET}
                            onClick={() =>
                              setGoalDraft({ ...goalDraft, [t]: goalDraft[t] + 1 })
                            }
                          >
                            +
                          </button>
                        </div>
                      </div>
                    ))}
                    <div className="row-actions">
                      <button type="submit" className="solid">
                        Save goal
                      </button>
                      <button
                        type="button"
                        className="soft"
                        onClick={() => {
                          setGoalsFor(null);
                          setGoalDraft(null);
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="manage-row">
                    <strong>{p.name}</strong>
                    <div className="row-actions">
                      <button
                        type="button"
                        className="soft"
                        aria-label={`Rename ${p.name}`}
                        onClick={() =>
                          setGate(
                            p.pin
                              ? { kind: "unlock", id: p.id, then: "rename" }
                              : { kind: "create", id: p.id, then: "rename" },
                          )
                        }
                      >
                        Rename
                      </button>
                      <button
                        type="button"
                        className="soft"
                        aria-label={`Weekly goal for ${p.name}`}
                        onClick={() =>
                          store.parentPin
                            ? setGate({ kind: "goals", id: p.id })
                            : openGoals(p.id)
                        }
                      >
                        Goal
                      </button>
                      <button
                        type="button"
                        className="soft"
                        aria-label={`Export logs for ${p.name}`}
                        onClick={() =>
                          setGate(
                            p.pin
                              ? { kind: "unlock", id: p.id, then: "export" }
                              : { kind: "create", id: p.id, then: "export" },
                          )
                        }
                      >
                        Export
                      </button>
                      <button
                        type="button"
                        className="soft danger"
                        aria-label={`Delete ${p.name}`}
                        onClick={() =>
                          setGate(
                            p.pin
                              ? { kind: "unlock", id: p.id, then: "delete" }
                              : { kind: "create", id: p.id, then: "delete" },
                          )
                        }
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        <div className="row-actions backup">
          {store.players.length > 1 && (
            <button
              type="button"
              className="soft"
              onClick={() => setGate({ kind: "exportAll", index: 0 })}
            >
              Export logs (all players)
            </button>
          )}
          <button
            type="button"
            className="soft"
            onClick={() => fileRef.current?.click()}
          >
            Import logs
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            aria-label="Import logs file"
            onChange={(e) => importLogs(e.target.files?.[0])}
          />
        </div>
        <div className="parent-pin">
          <strong>Parent PIN</strong>
          <p className="muted">
            {store.parentPin
              ? "A Parent PIN is set. It can reset any player’s forgotten PIN."
              : "Optional. A grown-up’s 4-digit PIN that can reset a player’s forgotten PIN."}
          </p>
          <div className="row-actions">
            {store.parentPin ? (
              <>
                <button
                  type="button"
                  className="soft"
                  onClick={() => setGate({ kind: "parent", mode: "change" })}
                >
                  Change Parent PIN
                </button>
                <button
                  type="button"
                  className="soft"
                  onClick={() => setGate({ kind: "parent", mode: "remove" })}
                >
                  Remove Parent PIN
                </button>
              </>
            ) : (
              <button
                type="button"
                className="soft"
                onClick={() => setGate({ kind: "parent", mode: "set" })}
              >
                Set Parent PIN
              </button>
            )}
          </div>
          <small className="pin-note">{PIN_NOTE}</small>
        </div>
        {message && (
          <p role="status" className="notice good">
            {message}
          </p>
        )}
      </details>
      <p className="fine">No accounts. No tracking. Progress, not pressure.</p>
    </div>
  );
}

/* ---------------- PIN screens ---------------- */

function PinShell({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="card pin-card" aria-labelledby="pin-title">
      <div className="pin-lock" aria-hidden="true">
        <Icon name="lock" size={26} />
      </div>
      <h2 id="pin-title">{title}</h2>
      {children}
    </section>
  );
}

/** Two masked boxes for choosing a new PIN. Returns an error or null. */
function newPinProblem(pin: string, again: string): string | null {
  if (!isValidPin(pin)) return "The PIN needs exactly 4 numbers.";
  if (pin !== again) return "The two PINs don’t match. Try again.";
  return null;
}

function PinGate({
  gate,
  store,
  onGate,
  onStore,
  onDone,
  onAdded,
  onExportAll,
  onMessage,
  onDelete,
  onGoals,
}: {
  gate: Gate;
  store: PlayersStore;
  onGate: (g: Gate | null) => void;
  onStore: (s: PlayersStore) => void;
  onDone: (id: string, then: Action) => void;
  onAdded: (next: PlayersStore, id: string) => void;
  onExportAll: () => void;
  onMessage: (m: string) => void;
  onDelete: (id: string) => void;
  onGoals: (id: string) => void;
}) {
  const [pin, setPin] = useState("");
  const [again, setAgain] = useState("");
  const [current, setCurrent] = useState("");
  const [typedName, setTypedName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [, tick] = useState(0);
  // Refresh the countdown while locked.
  useEffect(() => {
    const t = window.setInterval(() => tick((n) => n + 1), 1000);
    return () => window.clearInterval(t);
  }, []);
  const cancel = () => onGate(null);

  const player =
    "id" in gate ? store.players.find((p) => p.id === gate.id) : undefined;
  if ("id" in gate && !player) {
    onGate(null);
    return null;
  }

  function lockedMessage(rec: PinRecord | undefined) {
    const left = rec ? secondsLeft(rec) : 0;
    return left > 0 ? `Too many tries. Please wait ${left} seconds.` : "";
  }

  async function checkAgainst(
    rec: PinRecord,
    save: (next: PinRecord) => void,
  ): Promise<boolean> {
    const result = await checkPin(rec, pin);
    save(result.record);
    if (!result.ok) {
      setError(result.message);
      setPin("");
      return false;
    }
    return true;
  }
  const savePlayerPin = (id: string) => (next: PinRecord) => {
    if (
      JSON.stringify(next) !==
      JSON.stringify(store.players.find((p) => p.id === id)?.pin)
    )
      onStore(updatePlayerPin(store, id, next));
  };
  const saveParentPin = (next: PinRecord) => {
    if (JSON.stringify(next) !== JSON.stringify(store.parentPin))
      onStore({ ...store, parentPin: next });
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      if (gate.kind === "new") {
        const problem = newPinProblem(pin, again);
        if (problem) return setError(problem);
        const res = addPlayer(store, gate.name, await makePinRecord(pin));
        onAdded(res.store, res.player.id);
      } else if (gate.kind === "create" && player) {
        const problem = newPinProblem(pin, again);
        if (problem) return setError(problem);
        onStore(setPlayerPin(store, player.id, await makePinRecord(pin)));
        onDone(player.id, gate.then);
      } else if (gate.kind === "unlock" && player?.pin) {
        if (await checkAgainst(player.pin, savePlayerPin(player.id)))
          onDone(player.id, gate.then);
      } else if (gate.kind === "resetNew" && player) {
        const problem = newPinProblem(pin, again);
        if (problem) return setError(problem);
        onStore(setPlayerPin(store, player.id, await makePinRecord(pin)));
        onGate(null);
        onMessage(`${player.name} has a new PIN.`);
      } else if (gate.kind === "forgot" && player) {
        if (store.parentPin) {
          if (await checkAgainst(store.parentPin, saveParentPin))
            onGate({ kind: "resetNew", id: player.id });
        } else if (
          cleanName(typedName).toLowerCase() !== player.name.toLowerCase()
        ) {
          setError(`Type ${player.name} exactly to continue.`);
        } else if (
          window.confirm(
            `Reset ${player.name}’s PIN? ${player.name}’s logs stay on this phone, and a new PIN is chosen next.`,
          )
        ) {
          onGate({ kind: "resetNew", id: player.id });
        }
      } else if (gate.kind === "goals" && player) {
        if (!store.parentPin) return onGoals(player.id);
        if (await checkAgainst(store.parentPin, saveParentPin))
          onGoals(player.id);
      } else if (gate.kind === "exportAll") {
        const list = store.players;
        const p = list[gate.index];
        if (!p) return onExportAll();
        const next = () =>
          gate.index + 1 >= list.length
            ? onExportAll()
            : onGate({ kind: "exportAll", index: gate.index + 1 });
        if (!p.pin) {
          const problem = newPinProblem(pin, again);
          if (problem) return setError(problem);
          onStore(setPlayerPin(store, p.id, await makePinRecord(pin)));
          // store update re-renders; continue with the next player
          setPin("");
          setAgain("");
          next();
        } else if (await checkAgainst(p.pin, savePlayerPin(p.id))) {
          setPin("");
          next();
        }
      } else if (gate.kind === "parent") {
        if (gate.mode !== "set") {
          if (!store.parentPin) return onGate(null);
          if (!(await checkAgainst(store.parentPin, saveParentPin))) return;
          if (gate.mode === "remove") {
            const { parentPin: _p, ...rest } = store;
            onStore(rest);
            onGate(null);
            onMessage("Parent PIN removed.");
            return;
          }
          // change: move on to choosing the new one
          onGate({ kind: "parent", mode: "set" });
          setPin("");
          setAgain("");
          setCurrent("");
          return;
        }
        const problem = newPinProblem(pin, again);
        if (problem) return setError(problem);
        onStore({ ...store, parentPin: await makePinRecord(pin) });
        onGate(null);
        onMessage("Parent PIN saved.");
      }
    } finally {
      setBusy(false);
    }
  }

  const back = (
    <button type="button" className="soft" onClick={cancel}>
      Back
    </button>
  );
  const err = error && (
    <p role="alert" className="field-error">
      {error}
    </p>
  );
  const choose = (title: string, intro: string, label = "Save PIN") => (
    <PinShell title={title}>
      <p className="muted">{intro}</p>
      <form className="add-form" onSubmit={submit} noValidate>
        <PinField
          id="pin-new"
          label="Choose a 4-digit PIN"
          value={pin}
          onChange={(v) => {
            setPin(v);
            setError("");
          }}
          autoFocus
        />
        <PinField
          id="pin-again"
          label="Type the PIN again"
          value={again}
          onChange={(v) => {
            setAgain(v);
            setError("");
          }}
        />
        {err}
        <div className="row-actions">
          <button type="submit" className="solid" disabled={busy}>
            {label}
          </button>
          {back}
        </div>
        {LOCK_NOTE}
      </form>
    </PinShell>
  );
  const enter = (
    title: string,
    intro: string,
    rec: PinRecord | undefined,
    extra?: React.ReactNode,
    label = "Continue",
  ) => {
    const locked = lockedMessage(rec);
    return (
      <PinShell title={title}>
        <p className="muted">{intro}</p>
        <form className="add-form" onSubmit={submit} noValidate>
          <PinField
            id="pin-enter"
            label="4-digit PIN"
            value={pin}
            onChange={(v) => {
              setPin(v);
              setError("");
            }}
            autoFocus
          />
          {locked ? (
            <p role="status" className="field-error">
              {locked}
            </p>
          ) : (
            err
          )}
          <div className="row-actions">
            <button
              type="submit"
              className="solid"
              disabled={busy || Boolean(locked)}
            >
              {label}
            </button>
            {back}
          </div>
          {extra}
          {LOCK_NOTE}
        </form>
      </PinShell>
    );
  };

  const actionWord: Record<Action, string> = {
    open: "open",
    rename: "rename",
    export: "export the logs of",
    delete: "delete",
  };

  if (gate.kind === "new")
    return choose(
      `Choose a PIN for ${gate.name}`,
      "Pick 4 numbers and remember them. You’ll type them each time you open this player.",
      "Save and start",
    );
  if (gate.kind === "create" && player)
    return choose(
      `Create a PIN for ${player.name}`,
      gate.then === "open"
        ? `${player.name} doesn’t have a PIN yet. Pick 4 numbers to keep these logs private.`
        : `To ${actionWord[gate.then]} ${player.name}, first create ${player.name}’s 4-digit PIN.`,
      gate.then === "open" ? "Save and start" : "Save PIN",
    );
  if (gate.kind === "resetNew" && player)
    return choose(
      `New PIN for ${player.name}`,
      "Pick 4 new numbers. The logs stay as they are.",
    );
  if (gate.kind === "unlock" && player)
    return enter(
      gate.then === "open" ? `Hi ${player.name}!` : `PIN for ${player.name}`,
      `Type ${player.name}’s PIN to ${actionWord[gate.then]} ${gate.then === "open" ? "your training" : "this player"}.`,
      player.pin,
      <button
        type="button"
        className="linklike"
        onClick={() => onGate({ kind: "forgot", id: player.id })}
      >
        Forgot PIN?
      </button>,
      gate.then === "open" ? "Start" : "Continue",
    );
  if (gate.kind === "forgot" && player) {
    if (store.parentPin)
      return enter(
        `Reset ${player.name}’s PIN`,
        "Ask a grown-up to type the Parent PIN.",
        store.parentPin,
        undefined,
        "Continue",
      );
    return (
      <PinShell title={`Reset ${player.name}’s PIN`}>
        <p className="muted">
          No Parent PIN is set on this phone. Type {player.name}’s name to reset
          the PIN and keep {player.name}’s logs. Or delete this player and start
          fresh.
        </p>
        <form className="add-form" onSubmit={submit} noValidate>
          <label htmlFor="forgot-name">Type “{player.name}”</label>
          <input
            id="forgot-name"
            value={typedName}
            maxLength={MAX_NAME + 5}
            autoComplete="off"
            onChange={(e) => {
              setTypedName(e.target.value);
              setError("");
            }}
          />
          {err}
          <div className="row-actions">
            <button type="submit" className="solid">
              Reset PIN, keep logs
            </button>
            <button
              type="button"
              className="soft danger"
              onClick={() => {
                onGate(null);
                onDelete(player.id);
              }}
            >
              Delete {player.name}
            </button>
            {back}
          </div>
        </form>
      </PinShell>
    );
  }
  if (gate.kind === "goals" && player)
    return enter(
      `Weekly goal for ${player.name}`,
      "Ask a grown-up to type the Parent PIN to change the weekly goal.",
      store.parentPin,
    );
  if (gate.kind === "exportAll") {
    const p = store.players[gate.index];
    if (!p) {
      onExportAll();
      return null;
    }
    const intro = `Exporting all players needs each player’s PIN. Player ${gate.index + 1} of ${store.players.length}.`;
    if (!p.pin)
      return choose(
        `Create a PIN for ${p.name}`,
        `${intro} ${p.name} doesn’t have a PIN yet.`,
      );
    return enter(`PIN for ${p.name}`, intro, p.pin);
  }
  if (gate.kind === "parent") {
    if (gate.mode === "set")
      return choose(
        "Choose a Parent PIN",
        "A grown-up picks 4 numbers. It can reset any player’s forgotten PIN.",
      );
    return enter(
      gate.mode === "remove" ? "Remove Parent PIN" : "Change Parent PIN",
      "Type the current Parent PIN.",
      store.parentPin,
      undefined,
      gate.mode === "remove" ? "Remove" : "Continue",
    );
  }
  return null;
}
