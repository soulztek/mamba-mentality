import { it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../src/App";
import {
  renderApp,
  TEST_PIN,
  createPin,
  enterPin,
  testPinRecord,
} from "./helpers";

import {
  CHECKLIST_KEY,
  DRIBBLING_CHECKLIST_KEY,
  SCORER_CHECKLIST_KEY,
  freshChecklist,
} from "../src/checklist";
import { DATA_KEY, freshStore } from "../src/model";
import { TRACKER_KEY } from "../src/tracker";
import {
  PLAYERS_KEY,
  addPlayer,
  applyImport,
  buildExport,
  loadPlayers,
  nameError,
  parseExport,
  scopedKey,
  type PlayersStore,
} from "../src/players";
import { quotes, quoteForDay } from "../src/quotes";

const entry = (id: string, date: string, made = 7) => ({
  id,
  date,
  shots: { freeThrow: made },
  sprints: { fullCourt: 6.4 },
  savedAt: 1,
});
const trackerJson = (...entries: unknown[]) =>
  JSON.stringify({ version: 1, entries });
const read = (k: string) => JSON.parse(localStorage.getItem(k) ?? "null");

it("is renamed to Mamba Mentality everywhere a person can see it", async () => {
  const html = readFileSync("index.html", "utf8");
  expect(html).toContain("<title>Mamba Mentality</title>");
  expect(html).toContain(
    '<meta name="apple-mobile-web-app-title" content="Mamba Mentality"',
  );
  const manifest = JSON.parse(
    readFileSync("public/manifest.webmanifest", "utf8"),
  );
  expect(manifest.name).toBe("Mamba Mentality");
  expect(manifest.short_name).toBe("Mamba Mentality");
  // The link and installed home-screen app keep working.
  expect(manifest.start_url).toBe("/mamba-mentality/");
  expect(manifest.id).toBe("/mamba-mentality/");
  expect(readFileSync("public/icons/mark.svg", "utf8")).not.toContain("JTC");
});

it("migrates every existing log into a Jayce profile and leaves the old keys untouched", async () => {
  const old = freshStore();
  old.current.counts.s0 = 5;
  const ck = freshChecklist();
  ck.checks.warmup = true;
  const raws = {
    [CHECKLIST_KEY]: JSON.stringify(ck),
    [TRACKER_KEY]: trackerJson(entry("a", "2026-12-01")),
    [DATA_KEY]: JSON.stringify(old),
  };
  for (const [k, v] of Object.entries(raws)) localStorage.setItem(k, v);

  const store = loadPlayers();
  expect(store.players).toEqual([{ id: "jayce", name: "Jayce" }]);
  expect(store.lastId).toBe("jayce");
  for (const [k, v] of Object.entries(raws)) {
    expect(localStorage.getItem(scopedKey(k, "jayce"))).toBe(v);
    expect(localStorage.getItem(k)).toBe(v);
  }
  // Running it again changes nothing and never duplicates the player.
  expect(loadPlayers()).toEqual(store);
  expect(read(PLAYERS_KEY).players).toHaveLength(1);
});

it("opens Jayce's old data in the app after migration", async () => {
  localStorage.setItem(TRACKER_KEY, trackerJson(entry("a", "2026-12-01", 8)));
  localStorage.setItem(
    CHECKLIST_KEY,
    JSON.stringify({
      ...freshChecklist(),
      checks: { ...freshChecklist().checks, warmup: true },
    }),
  );
  render(<App />);
  // Opening page: picker with Jayce, no tabs yet.
  expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /^Jayce/ }));
  // Jayce has no PIN yet, so the first open asks to create one.
  await createPin(TEST_PIN, "Save and start");
  await waitFor(() =>
    expect(screen.getByLabelText("Warm-up done")).toBeChecked(),
  );
  fireEvent.click(screen.getByRole("tab", { name: "Assessments" }));
  expect(screen.getByRole("article")).toHaveTextContent("8");
});

it("starts empty on a new phone: quote, who's training, add player", async () => {
  const u = userEvent.setup();
  render(<App />);
  expect(
    screen.getByRole("heading", { level: 1, name: "Mamba Mentality" }),
  ).toBeVisible();
  expect(screen.getByText("Who’s training?")).toBeVisible();
  expect(screen.getByText(/Kobe Bryant/)).toBeVisible();
  expect(localStorage.getItem(PLAYERS_KEY)).toBeNull();
  expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
  // Only a first name or nickname is asked for, then a PIN.
  expect(screen.getByLabelText("First name or nickname")).toBeVisible();
  expect(screen.getAllByRole("textbox")).toHaveLength(1);
  await u.click(screen.getByRole("button", { name: "Next: choose a PIN" }));
  expect(screen.getByRole("alert")).toHaveTextContent("first name or nickname");
  await u.type(screen.getByLabelText("First name or nickname"), "  Marcus  ");
  await u.click(screen.getByRole("button", { name: "Next: choose a PIN" }));
  await createPin("1357", "Save and start");
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Training as Marcus. Switch player" }),
    ).toBeVisible(),
  );
  expect(
    screen.getByRole("button", { name: "Training as Marcus. Switch player" }),
  ).toBeVisible();
  expect(screen.getByRole("tablist")).toBeVisible();
  expect(read(PLAYERS_KEY).players.map((p: any) => p.name)).toEqual(["Marcus"]);
});

it("keeps every player's logs and checklists separate", async () => {
  const u = userEvent.setup();
  await renderApp();
  fireEvent.click(screen.getByLabelText("Warm-up done"));
  fireEvent.click(screen.getByRole("tab", { name: "Dribbling" }));
  fireEvent.click(screen.getAllByRole("checkbox")[0]);
  // Switch players and add a friend's son.
  await u.click(screen.getByRole("button", { name: /Switch player/ }));
  await u.click(screen.getByRole("button", { name: "+ Add player" }));
  await u.type(screen.getByLabelText("First name or nickname"), "Eli");
  await u.click(screen.getByRole("button", { name: "Next: choose a PIN" }));
  await createPin("1357", "Save and start");
  await waitFor(() => expect(screen.getByText("0 / 18 checked")).toBeVisible());
  fireEvent.click(screen.getByRole("tab", { name: "Fundamentals" }));
  expect(screen.getByLabelText("Warm-up done")).not.toBeChecked();
  fireEvent.click(screen.getByRole("tab", { name: "Assessments" }));
  expect(screen.getByRole("tab", { name: "Assessments" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  const eli = read(PLAYERS_KEY).players.find((p: any) => p.name === "Eli");
  expect(localStorage.getItem(scopedKey(CHECKLIST_KEY, eli.id))).not.toBeNull();
  // Jayce still has his checks.
  await u.click(screen.getByRole("button", { name: /Switch player/ }));
  await u.click(screen.getByRole("button", { name: /^Jayce/ }));
  await enterPin(TEST_PIN, "Start");
  await waitFor(() => expect(screen.getByRole("tablist")).toBeVisible());
  fireEvent.click(screen.getByRole("tab", { name: "Fundamentals" }));
  expect(screen.getByLabelText("Warm-up done")).toBeChecked();
  fireEvent.click(screen.getByRole("tab", { name: "Dribbling" }));
  expect(screen.getByText("1 / 18 checked")).toBeVisible();
});

it("validates names: required, trimmed, unique, and short", async () => {
  const players = [{ id: "a", name: "Jayce" }];
  expect(nameError("   ", players)).toMatch(/first name/);
  expect(nameError("jayce", players)).toMatch(/already/);
  expect(nameError("Jayce", players, "a")).toBeNull(); // keeping own name when renaming
  expect(nameError("Eli", players)).toBeNull();
  const store: PlayersStore = { version: 1, players, lastId: null };
  expect(addPlayer(store, "x".repeat(50)).player.name).toHaveLength(20);
});

it("renames a player, and only deletes after a confirm", async () => {
  const u = userEvent.setup();
  localStorage.setItem(
    scopedKey(TRACKER_KEY, "jayce"),
    trackerJson(entry("a", "2026-12-01")),
  );
  localStorage.setItem(
    PLAYERS_KEY,
    JSON.stringify({
      version: 1,
      players: [{ id: "jayce", name: "Jayce", pin: await testPinRecord() }],
      lastId: "jayce",
    }),
  );
  render(<App />);
  await u.click(screen.getByText("Manage players & logs"));
  await u.click(screen.getByRole("button", { name: "Rename Jayce" }));
  // Rename needs the player's PIN.
  await enterPin(TEST_PIN, "Continue");
  const box = await screen.findByLabelText("New name for Jayce");
  await u.clear(box);
  await u.type(box, "J-Money");
  await u.click(screen.getByRole("button", { name: "Save name" }));
  expect(read(PLAYERS_KEY).players[0]).toMatchObject({
    id: "jayce",
    name: "J-Money",
  });
  // Declined confirm: nothing is deleted.
  (window.confirm as any).mockReturnValueOnce(false);
  await u.click(screen.getByRole("button", { name: "Delete J-Money" }));
  await enterPin(TEST_PIN, "Continue");
  await waitFor(() =>
    expect(window.confirm).toHaveBeenCalledWith(
      expect.stringContaining("J-Money"),
    ),
  );
  expect(read(PLAYERS_KEY).players).toHaveLength(1);
  expect(localStorage.getItem(scopedKey(TRACKER_KEY, "jayce"))).not.toBeNull();
  // Accepted confirm: the player and their logs go.
  // (Manage is collapsed again after the PIN screen, so open it.)
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Delete J-Money" }),
    ).toBeInTheDocument(),
  );
  const manage = screen.getByText("Manage players & logs").closest("details")!;
  if (!manage.open) await u.click(screen.getByText("Manage players & logs"));
  await u.click(screen.getByRole("button", { name: "Delete J-Money" }));
  await enterPin(TEST_PIN, "Continue");
  await waitFor(() => expect(read(PLAYERS_KEY).players).toHaveLength(0));
  expect(localStorage.getItem(scopedKey(TRACKER_KEY, "jayce"))).toBeNull();
});

function twoPlayers() {
  let store: PlayersStore = { version: 1, players: [], lastId: null };
  const a = addPlayer(store, "Jayce");
  const b = addPlayer(a.store, "Eli");
  localStorage.setItem(
    scopedKey(TRACKER_KEY, a.player.id),
    trackerJson(entry("e1", "2026-12-01"), entry("e2", "2026-12-02", 9)),
  );
  localStorage.setItem(
    scopedKey(TRACKER_KEY, b.player.id),
    trackerJson(entry("e3", "2026-12-03", 3)),
  );
  const ck = freshChecklist();
  ck.checks.warmup = true;
  localStorage.setItem(
    scopedKey(CHECKLIST_KEY, a.player.id),
    JSON.stringify(ck),
  );
  return { store: b.store, a: a.player, b: b.player };
}

it("exports one player or everyone, and a file imports on another phone", async () => {
  const { store, a } = twoPlayers();
  const one = buildExport(store, [a.id], new Date("2026-12-09T10:00:00Z"));
  expect(one.app).toBe("mamba-mentality");
  expect(one.players.map((p) => p.name)).toEqual(["Jayce"]);
  expect(one.players[0].tracker).toHaveLength(2);
  expect(one.players[0].checklists.fundamentals?.checks.warmup).toBe(true);
  expect(
    buildExport(
      store,
      store.players.map((p) => p.id),
    ).players,
  ).toHaveLength(2);

  const json = JSON.stringify(
    buildExport(
      store,
      store.players.map((p) => p.id),
    ),
  );
  // "Another phone": clean storage.
  localStorage.clear();
  const phone2: PlayersStore = { version: 1, players: [], lastId: null };
  const res = applyImport(phone2, parseExport(json));
  expect(res.added).toEqual(["Jayce", "Eli"]);
  expect(res.entries).toBe(3);
  const jayce = res.store.players.find((p) => p.name === "Jayce")!;
  expect(read(scopedKey(TRACKER_KEY, jayce.id)).entries).toHaveLength(2);
  expect(read(scopedKey(CHECKLIST_KEY, jayce.id)).checks.warmup).toBe(true);
  expect(read(PLAYERS_KEY).players).toHaveLength(2);
});

it("importing the same file twice merges without duplicating entries", async () => {
  const { store } = twoPlayers();
  const file = parseExport(
    JSON.stringify(
      buildExport(
        store,
        store.players.map((p) => p.id),
      ),
    ),
  );
  const again = applyImport(store, file);
  expect(again.added).toEqual([]);
  expect(again.merged).toEqual(["Jayce", "Eli"]);
  expect(again.entries).toBe(0);
  const jayce = store.players[0];
  expect(read(scopedKey(TRACKER_KEY, jayce.id)).entries).toHaveLength(2);
});

it("rejects files that are not Mamba Mentality logs without changing anything", async () => {
  expect(() => parseExport("nope")).toThrow(/isn't a Mamba/);
  expect(() =>
    parseExport(JSON.stringify({ app: "other", version: 1, players: [] })),
  ).toThrow();
  expect(() =>
    parseExport(
      JSON.stringify({
        app: "mamba-mentality",
        version: 1,
        players: [{ name: "  " }],
      }),
    ),
  ).toThrow(/no players/);
  // Bad entries inside a good file are dropped, not trusted.
  const f = parseExport(
    JSON.stringify({
      app: "mamba-mentality",
      version: 1,
      players: [
        {
          name: "Z",
          tracker: [
            { id: "x", date: "nope", shots: { freeThrow: 99 } },
            entry("ok", "2026-01-02"),
          ],
        },
      ],
    }),
  );
  expect(f.players[0].tracker.map((e) => e.id)).toEqual(["ok"]);
});

it("imports a logs file picked on the opening page", async () => {
  const { store } = twoPlayers();
  const json = JSON.stringify(buildExport(store, [store.players[1].id]));
  localStorage.clear();
  render(<App />);
  const input = screen.getByLabelText("Import logs file");
  const file = new File([json], "logs.json", { type: "application/json" });
  Object.defineProperty(file, "text", { value: () => Promise.resolve(json) });
  fireEvent.change(input, { target: { files: [file] } });
  await waitFor(() =>
    expect(screen.getByRole("status")).toHaveTextContent("Added Eli"),
  );
  expect(screen.getByRole("button", { name: /^Eli/ })).toBeVisible();
  const bad = new File(["nope"], "x.json");
  Object.defineProperty(bad, "text", { value: () => Promise.resolve("nope") });
  fireEvent.change(input, { target: { files: [bad] } });
  await waitFor(() =>
    expect(screen.getByRole("status")).toHaveTextContent("Nothing was changed"),
  );
});

it("rotates three verified Kobe Bryant quotes one per day, with 'afraid to fail' on Dec 9, 2026", async () => {
  expect(quotes).toHaveLength(3);
  for (const q of quotes) {
    expect(q.attribution).toMatch(/^Kobe Bryant/);
    expect(q.source).toMatch(/https:\/\//);
  }
  const fail = "If you’re afraid to fail, then you’re probably going to fail.";
  expect(quotes.map((q) => q.text)).toContain(fail);
  expect(quoteForDay(new Date(2026, 11, 9)).text).toBe(fail);
  const three = [9, 10, 11].map((d) => quoteForDay(new Date(2026, 11, d)).text);
  expect(new Set(three).size).toBe(3);
  // Repeats every three days.
  expect(quoteForDay(new Date(2026, 11, 12))).toBe(quotes[0]);
  render(<App />);
  expect(screen.getByRole("figure")).toHaveTextContent(
    `“${quoteForDay().text}”`,
  );
  expect(screen.getByRole("figure")).toHaveTextContent("— Kobe Bryant");
});
