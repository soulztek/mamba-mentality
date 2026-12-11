import { it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../src/App";
import {
  PLAYERS_KEY,
  buildExport,
  loadPlayers,
  scopedKey,
} from "../src/players";
import { TRACKER_KEY } from "../src/tracker";
import { checkPin, hashPin, makePinRecord, pinMatches } from "../src/pin";
import { TEST_PIN, createPin, enterPin, testPinRecord } from "./helpers";

const players = () => JSON.parse(localStorage.getItem(PLAYERS_KEY)!);
const seed = (list: unknown[], extra: Record<string, unknown> = {}) =>
  localStorage.setItem(
    PLAYERS_KEY,
    JSON.stringify({ version: 1, players: list, lastId: null, ...extra }),
  );
const openManage = () =>
  fireEvent.click(screen.getByText("Manage players & logs"));

it("stores only a salted SHA-256 hash, never the PIN itself", async () => {
  const a = await makePinRecord("1234");
  const b = await makePinRecord("1234");
  expect(a.hash).toMatch(/^[0-9a-f]{64}$/);
  expect(a.salt).not.toBe(b.salt);
  expect(a.hash).not.toBe(b.hash); // salted
  expect(a.hash).toBe(await hashPin("1234", a.salt));
  expect(JSON.stringify(a)).not.toContain("1234");
  expect(await pinMatches(a, "1234")).toBe(true);
  expect(await pinMatches(a, "1235")).toBe(false);
});

it("locks for 30 seconds after 5 wrong tries", async () => {
  let rec = await makePinRecord("1234");
  const t0 = 1_000_000;
  for (let i = 1; i <= 4; i++) {
    const r = await checkPin(rec, "0000", t0);
    expect(r.ok).toBe(false);
    expect(r.message).toContain(
      `${5 - i} ${5 - i === 1 ? "try" : "tries"} left`,
    );
    rec = r.record;
  }
  const fifth = await checkPin(rec, "0000", t0);
  expect(fifth.message).toContain("wait 30 seconds");
  rec = fifth.record;
  // Even the right PIN is refused while locked.
  const locked = await checkPin(rec, "1234", t0 + 10_000);
  expect(locked.ok).toBe(false);
  expect(locked.message).toContain("wait 20 seconds");
  const after = await checkPin(rec, "1234", t0 + 30_000);
  expect(after.ok).toBe(true);
  expect(after.record.fails).toBe(0);
});

it("adding a player asks for a 4-digit PIN twice, masked, with a number keypad", async () => {
  const u = userEvent.setup();
  render(<App />);
  await u.type(screen.getByLabelText("First name or nickname"), "Marcus");
  await u.click(screen.getByRole("button", { name: "Next: choose a PIN" }));
  const pin = screen.getByLabelText("Choose a 4-digit PIN");
  const again = screen.getByLabelText("Type the PIN again");
  for (const box of [pin, again]) {
    expect(box).toHaveAttribute("type", "password");
    expect(box).toHaveAttribute("inputmode", "numeric");
    expect(box).toHaveAttribute("maxlength", "4");
  }
  // Nothing saved until the PIN is set.
  expect(localStorage.getItem(PLAYERS_KEY)).toBeNull();
  fireEvent.change(pin, { target: { value: "12a3" } });
  expect(pin).toHaveValue("123");
  fireEvent.click(screen.getByRole("button", { name: "Save and start" }));
  expect(screen.getByRole("alert")).toHaveTextContent("exactly 4 numbers");
  fireEvent.change(pin, { target: { value: "1234" } });
  fireEvent.change(again, { target: { value: "4321" } });
  fireEvent.click(screen.getByRole("button", { name: "Save and start" }));
  expect(screen.getByRole("alert")).toHaveTextContent("don’t match");
  expect(localStorage.getItem(PLAYERS_KEY)).toBeNull();
  fireEvent.change(again, { target: { value: "1234" } });
  expect(screen.getByText(/not bank-level security/)).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Save and start" }));
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Training as Marcus. Switch player" }),
    ).toBeVisible(),
  );
  const saved = players().players[0];
  expect(saved.name).toBe("Marcus");
  expect(saved.pin.hash).toBe(await hashPin("1234", saved.pin.salt));
  expect(localStorage.getItem(PLAYERS_KEY)).not.toContain('"1234"');
});

it("opening a profile asks for the PIN: wrong shows a gentle message, right opens", async () => {
  seed([{ id: "pjayce", name: "Jayce", pin: await testPinRecord() }]);
  render(<App />);
  fireEvent.click(screen.getByRole("button", { name: /^Jayce/ }));
  expect(screen.getByRole("heading", { name: "Hi Jayce!" })).toBeVisible();
  expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
  expect(screen.getByLabelText("4-digit PIN")).toHaveAttribute(
    "type",
    "password",
  );
  await enterPin("1111", "Start");
  await waitFor(() =>
    expect(screen.getByRole("alert")).toHaveTextContent(
      "That PIN isn’t right. 4 tries left.",
    ),
  );
  expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
  expect(players().players[0].pin.fails).toBe(1);
  await enterPin(TEST_PIN, "Start");
  await waitFor(() => expect(screen.getByRole("tablist")).toBeVisible());
  expect(players().players[0].pin.fails).toBe(0);
});

it("after 5 wrong tries the PIN screen waits 30 seconds, even after a reload", async () => {
  seed([{ id: "pjayce", name: "Jayce", pin: await testPinRecord() }]);
  const r = render(<App />);
  fireEvent.click(screen.getByRole("button", { name: /^Jayce/ }));
  for (let i = 0; i < 5; i++) {
    await enterPin("0000", "Start");
    await waitFor(() => expect(players().players[0].pin.fails).toBe(i + 1));
  }
  await waitFor(() =>
    expect(screen.getByText(/Too many tries. Please wait/)).toBeVisible(),
  );
  expect(screen.getByRole("button", { name: "Start" })).toBeDisabled();
  r.unmount();
  render(<App />);
  fireEvent.click(screen.getByRole("button", { name: /^Jayce/ }));
  await enterPin(TEST_PIN, "Start");
  await waitFor(() =>
    expect(screen.getByText(/Too many tries. Please wait/)).toBeVisible(),
  );
  expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
});

it("Jayce from before PINs is asked to create one the first time, then needs it", async () => {
  localStorage.setItem(
    TRACKER_KEY,
    JSON.stringify({
      version: 1,
      entries: [
        {
          id: "a",
          date: "2026-12-01",
          shots: { freeThrow: 8 },
          sprints: {},
          savedAt: 1,
        },
      ],
    }),
  );
  const r = render(<App />); // migrates old data into Jayce
  fireEvent.click(screen.getByRole("button", { name: /^Jayce/ }));
  expect(
    screen.getByRole("heading", { name: "Create a PIN for Jayce" }),
  ).toBeVisible();
  await createPin("4321", "Save and start");
  await waitFor(() => expect(screen.getByRole("tablist")).toBeVisible());
  expect(players().players[0].pin.hash).toBe(
    await hashPin("4321", players().players[0].pin.salt),
  );
  // Old logs are still there.
  fireEvent.click(screen.getByRole("tab", { name: "Assessments" }));
  expect(screen.getByRole("article")).toHaveTextContent("8");
  // Next launch: locked again, PIN required.
  r.unmount();
  render(<App />);
  expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /^Jayce/ }));
  expect(screen.getByRole("heading", { name: "Hi Jayce!" })).toBeVisible();
  await enterPin("4321", "Start");
  await waitFor(() => expect(screen.getByRole("tablist")).toBeVisible());
});

it("Switch locks the profile again", async () => {
  seed([{ id: "pjayce", name: "Jayce", pin: await testPinRecord() }]);
  render(<App />);
  fireEvent.click(screen.getByRole("button", { name: /^Jayce/ }));
  await enterPin(TEST_PIN, "Start");
  await waitFor(() => expect(screen.getByRole("tablist")).toBeVisible());
  fireEvent.click(screen.getByRole("button", { name: /Switch player/ }));
  expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /^Jayce/ }));
  expect(screen.getByLabelText("4-digit PIN")).toBeVisible();
  expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
});

it("rename, delete and export each need that player's PIN", async () => {
  seed([{ id: "pjayce", name: "Jayce", pin: await testPinRecord() }]);
  render(<App />);
  openManage();
  for (const action of ["Rename", "Export", "Delete"]) {
    fireEvent.click(
      screen.getByRole("button", {
        name: action === "Export" ? "Export logs for Jayce" : `${action} Jayce`,
      }),
    );
    expect(
      screen.getByRole("heading", { name: "PIN for Jayce" }),
    ).toBeVisible();
    await enterPin("9999", "Continue");
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("isn’t right"),
    );
    // A wrong PIN does nothing.
    expect(players().players).toHaveLength(1);
    expect(
      screen.queryByLabelText("New name for Jayce"),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    openManage();
  }
  // Right PIN lets the rename through.
  fireEvent.click(screen.getByRole("button", { name: "Rename Jayce" }));
  await enterPin(TEST_PIN, "Continue");
  expect(await screen.findByLabelText("New name for Jayce")).toBeInTheDocument();
});

it("forgot PIN without a Parent PIN: type the player's name, confirm, choose a new PIN, keep logs", async () => {
  seed([{ id: "pjayce", name: "Jayce", pin: await testPinRecord() }]);
  localStorage.setItem(
    scopedKey(TRACKER_KEY, "pjayce"),
    JSON.stringify({
      version: 1,
      entries: [
        {
          id: "a",
          date: "2026-12-01",
          shots: { freeThrow: 8 },
          sprints: {},
          savedAt: 1,
        },
      ],
    }),
  );
  render(<App />);
  fireEvent.click(screen.getByRole("button", { name: /^Jayce/ }));
  fireEvent.click(screen.getByRole("button", { name: "Forgot PIN?" }));
  expect(
    screen.getByRole("heading", { name: "Reset Jayce’s PIN" }),
  ).toBeVisible();
  fireEvent.change(screen.getByLabelText("Type “Jayce”"), {
    target: { value: "Eli" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Reset PIN, keep logs" }));
  expect(screen.getByRole("alert")).toHaveTextContent("Type Jayce exactly");
  fireEvent.change(screen.getByLabelText("Type “Jayce”"), {
    target: { value: "jayce" },
  });
  (window.confirm as any).mockReturnValueOnce(false);
  fireEvent.click(screen.getByRole("button", { name: "Reset PIN, keep logs" }));
  expect(window.confirm).toHaveBeenCalledWith(
    expect.stringContaining("logs stay"),
  );
  expect(
    screen.queryByRole("heading", { name: "New PIN for Jayce" }),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Reset PIN, keep logs" }));
  expect(
    screen.getByRole("heading", { name: "New PIN for Jayce" }),
  ).toBeVisible();
  await createPin("5555", "Save PIN");
  await waitFor(() =>
    expect(screen.getByRole("status")).toHaveTextContent(
      "Jayce has a new PIN.",
    ),
  );
  expect(players().players[0].pin.hash).toBe(
    await hashPin("5555", players().players[0].pin.salt),
  );
  // Logs kept; the old PIN no longer works, the new one does.
  fireEvent.click(screen.getByRole("button", { name: /^Jayce/ }));
  await enterPin(TEST_PIN, "Start");
  await waitFor(() =>
    expect(screen.getByRole("alert")).toHaveTextContent("isn’t right"),
  );
  await enterPin("5555", "Start");
  await waitFor(() => expect(screen.getByRole("tablist")).toBeVisible());
  fireEvent.click(screen.getByRole("tab", { name: "Assessments" }));
  expect(screen.getByRole("article")).toHaveTextContent("8");
});

it("a Parent PIN can reset any player's forgotten PIN", async () => {
  seed([{ id: "pjayce", name: "Jayce", pin: await testPinRecord() }]);
  const oldHash = players().players[0].pin.hash;
  render(<App />);
  openManage();
  fireEvent.click(screen.getByRole("button", { name: "Set Parent PIN" }));
  await createPin("8642", "Save PIN");
  await waitFor(() =>
    expect(screen.getByRole("status")).toHaveTextContent("Parent PIN saved."),
  );
  expect(players().parentPin.hash).toBe(
    await hashPin("8642", players().parentPin.salt),
  );
  fireEvent.click(screen.getByRole("button", { name: /^Jayce/ }));
  fireEvent.click(screen.getByRole("button", { name: "Forgot PIN?" }));
  expect(
    screen.getByText("Ask a grown-up to type the Parent PIN."),
  ).toBeVisible();
  await enterPin("0000", "Continue");
  await waitFor(() =>
    expect(screen.getByRole("alert")).toHaveTextContent("isn’t right"),
  );
  await enterPin("8642", "Continue");
  expect(
    await screen.findByRole("heading", { name: "New PIN for Jayce" }),
  ).toBeVisible();
  await createPin("7777", "Save PIN");
  await waitFor(() =>
    expect(players().players[0].pin.hash).not.toBe(oldHash),
  );
  expect(players().players[0].pin.hash).toBe(
    await hashPin("7777", players().players[0].pin.salt),
  );
});

it("exports never include PIN hashes or salts", async () => {
  const pin = await testPinRecord();
  seed([{ id: "pjayce", name: "Jayce", pin }], {
    parentPin: await makePinRecord("8642"),
  });
  const store = loadPlayers();
  const json = JSON.stringify(buildExport(store, ["pjayce"]));
  expect(json).not.toContain(pin.hash);
  expect(json).not.toContain(pin.salt);
  expect(json).not.toContain(store.parentPin!.hash);
  expect(json).not.toMatch(/"pin"|parentPin|salt|hash/);
});

it("imported players have no PIN and must create one on first open", async () => {
  const file = {
    app: "mamba-mentality",
    version: 1,
    exportedAt: "",
    players: [
      {
        name: "Eli",
        // Even if a tampered file carries a PIN, it is ignored.
        pin: await testPinRecord(),
        tracker: [
          {
            id: "e1",
            date: "2026-12-03",
            shots: { freeThrow: 3 },
            sprints: {},
            savedAt: 1,
          },
        ],
        checklists: {},
      },
    ],
  };
  render(<App />);
  const input = screen.getByLabelText("Import logs file");
  const json = JSON.stringify(file);
  const f = new File([json], "logs.json", { type: "application/json" });
  Object.defineProperty(f, "text", { value: () => Promise.resolve(json) });
  fireEvent.change(input, { target: { files: [f] } });
  await waitFor(() =>
    expect(screen.getByRole("status")).toHaveTextContent("Added Eli"),
  );
  expect(players().players[0].pin).toBeUndefined();
  fireEvent.click(screen.getByRole("button", { name: /^Eli/ }));
  expect(
    screen.getByRole("heading", { name: "Create a PIN for Eli" }),
  ).toBeVisible();
  await createPin("1111", "Save and start");
  await waitFor(() => expect(screen.getByRole("tablist")).toBeVisible());
  expect(players().players[0].pin.hash).toBe(
    await hashPin("1111", players().players[0].pin.salt),
  );
});
