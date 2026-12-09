import { useRef, useState } from "react";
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
  MAX_IMPORT_BYTES,
  type PlayersStore,
} from "./players";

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

  function submitAdd(e: React.FormEvent) {
    e.preventDefault();
    const problem = nameError(draft, store.players);
    if (problem) return setError(problem);
    const { store: next, player } = addPlayer(store, draft);
    onStart(player.id, next);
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
      const parts = [
        result.added.length && `Added ${result.added.join(", ")}`,
        result.merged.length && `Merged into ${result.merged.join(", ")}`,
        result.skipped.length && `Skipped ${result.skipped.join(", ")}`,
      ].filter(Boolean);
      setMessage(
        `${parts.join(". ") || "Nothing new to add"}. ${result.entries} assessment ${result.entries === 1 ? "entry" : "entries"} imported.`,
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

  return (
    <div className="home" role="region" aria-label="Welcome">
      <figure className="quote-card">
        <blockquote>
          <p>“{quote.text}”</p>
        </blockquote>
        <figcaption>— {quote.attribution}</figcaption>
      </figure>

      <section className="card picker" aria-labelledby="who-title">
        <h2 id="who-title">Who’s training?</h2>
        {store.players.length > 0 && (
          <ul className="player-list">
            {store.players.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  className={`player-btn ${store.lastId === p.id ? "last" : ""}`}
                  onClick={() => onStart(p.id)}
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
                Save and start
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

      <details className="card manage">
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
                ) : (
                  <div className="manage-row">
                    <strong>{p.name}</strong>
                    <div className="row-actions">
                      <button
                        type="button"
                        className="soft"
                        aria-label={`Rename ${p.name}`}
                        onClick={() => {
                          setRenamingId(p.id);
                          setRenameDraft(p.name);
                          setRenameError("");
                        }}
                      >
                        Rename
                      </button>
                      <button
                        type="button"
                        className="soft"
                        aria-label={`Export logs for ${p.name}`}
                        onClick={() => exportLogs([p.id])}
                      >
                        Export
                      </button>
                      <button
                        type="button"
                        className="soft danger"
                        aria-label={`Delete ${p.name}`}
                        onClick={() => {
                          if (
                            window.confirm(
                              `Delete ${p.name} and all of ${p.name}’s logs on this phone? This can’t be undone. Export first if you want a backup.`,
                            )
                          ) {
                            onChange(removePlayer(store, p.id));
                            setMessage(`${p.name} was deleted.`);
                          }
                        }}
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
              onClick={() => exportLogs(store.players.map((p) => p.id))}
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
