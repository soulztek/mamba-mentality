import { it, expect, vi } from "vitest";
import { render, screen, fireEvent, within, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderApp, jk } from "./helpers";
import { CHECKLIST_KEY, SCORER_CHECKLIST_KEY } from "../src/checklist";
import { TRACKER_KEY, spots } from "../src/tracker";

async function openTracker() {
  await renderApp();
  fireEvent.click(screen.getByRole("tab", { name: "Assessments" }));
}
const stored = () =>
  JSON.parse(localStorage.getItem(jk(TRACKER_KEY)) ?? "null");
const spot = (label: string) =>
  screen.getByLabelText(`${label} makes out of 10`);
const secs = (label: string) => screen.getByLabelText(`${label} seconds`);
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
function seed(entries: unknown[]) {
  localStorage.setItem(
    jk(TRACKER_KEY),
    JSON.stringify({ version: 1, entries }),
  );
}

it("adds a third Assessments tab and leaves both workouts intact", async () => {
  await renderApp();
  expect(screen.getAllByRole("tab").map((t) => t.textContent)).toEqual([
    "Fundamentals",
    "45-Min Scorer",
    "Dribbling",
    "Stretching",
    "Assessments",
    "Log",
  ]);
  expect(screen.getAllByRole("checkbox")).toHaveLength(20);
  fireEvent.click(screen.getByRole("tab", { name: "45-Min Scorer" }));
  expect(screen.getAllByRole("checkbox")).toHaveLength(24);
  fireEvent.click(screen.getByRole("tab", { name: "Assessments" }));
  expect(
    screen.getByRole("heading", { level: 2, name: "Assessments" }),
  ).toBeVisible();
  expect(screen.getByText("Assessments: Shots & Speed")).toBeVisible();
  expect(screen.queryAllByRole("checkbox")).toHaveLength(0);
});

it("shows all 11 spots, 2 sprint times, stopwatch, calendar and a date defaulting to today", async () => {
  await openTracker();
  for (const s of spots) expect(spot(s.label)).toBeVisible();
  expect(spots).toHaveLength(11);
  expect(secs("Full court sprint")).toBeVisible();
  expect(secs("Suicide sprint")).toBeVisible();
  expect(screen.getAllByText("sec").length).toBeGreaterThan(0);
  expect(screen.getByLabelText("Stopwatch")).toBeVisible();
  expect(screen.getByLabelText("Calendar")).toBeVisible();
  expect(screen.getByLabelText("Date")).toHaveValue(today());
  expect(screen.queryByLabelText("Personal bests")).not.toBeInTheDocument();
});

it("clamps shots to 0–10, supports steppers, and rejects bad sprint times", async () => {
  const u = userEvent.setup();
  await openTracker();
  await u.type(spot("Free throw line"), "15");
  expect(spot("Free throw line")).toHaveValue("10");
  expect(screen.getByLabelText("More makes, Free throw line")).toBeDisabled();
  await u.clear(spot("Free throw line"));
  await u.type(spot("Free throw line"), "-4x");
  expect(spot("Free throw line")).toHaveValue("4");
  fireEvent.click(screen.getByLabelText("More makes, Free throw line"));
  expect(spot("Free throw line")).toHaveValue("5");
  fireEvent.click(screen.getByLabelText("Fewer makes, Top of the key"));
  expect(spot("Top of the key")).toHaveValue("");
  fireEvent.click(screen.getByLabelText("More makes, Top of the key"));
  expect(spot("Top of the key")).toHaveValue("1");
  fireEvent.click(screen.getByLabelText("Fewer makes, Top of the key"));
  expect(spot("Top of the key")).toHaveValue("0");
  fireEvent.click(screen.getByLabelText("Fewer makes, Top of the key"));
  expect(spot("Top of the key")).toHaveValue("");
  await u.type(secs("Suicide sprint"), "-31.256");
  expect(secs("Suicide sprint")).toHaveValue("31.25");
  await u.clear(secs("Suicide sprint"));
  await u.type(secs("Suicide sprint"), "0");
  await u.click(screen.getByRole("button", { name: "Save" }));
  expect(screen.getByRole("alert")).toHaveTextContent(
    /Suicide sprint: enter seconds above 0/,
  );
  expect(stored()).toBeNull();
});

it("needs at least one value, and refuses future dates", async () => {
  const u = userEvent.setup();
  await openTracker();
  await u.click(screen.getByRole("button", { name: "Save" }));
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Add at least one spot or one time.",
  );
  await u.type(spot("Left corner 3"), "5");
  fireEvent.change(screen.getByLabelText("Date"), {
    target: { value: "2999-01-01" },
  });
  await u.click(screen.getByRole("button", { name: "Save" }));
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Pick today or an earlier date.",
  );
  expect(stored()).toBeNull();
});

it("saves a full 13-field entry, persists it locally, and reloads it", async () => {
  const u = userEvent.setup();
  const r = await await renderApp();
  fireEvent.click(screen.getByRole("tab", { name: "Assessments" }));
  fireEvent.change(screen.getByLabelText("Date"), {
    target: { value: "2026-11-30" },
  });
  for (const s of spots) await u.type(spot(s.label), "7");
  await u.type(secs("Full court sprint"), "6.4");
  await u.type(secs("Suicide sprint"), "31.2");
  await u.click(screen.getByRole("button", { name: "Save" }));
  const saved = stored();
  expect(saved.version).toBe(1);
  expect(saved.entries).toHaveLength(1);
  expect(saved.entries[0].date).toBe("2026-11-30");
  expect(Object.keys(saved.entries[0].shots)).toHaveLength(11);
  expect(Object.values(saved.entries[0].shots).every((n) => n === 7)).toBe(
    true,
  );
  expect(saved.entries[0].sprints).toEqual({ fullCourt: 6.4, suicide: 31.2 });
  expect(spot("Left corner 3")).toHaveValue(""); // form resets
  const card = screen.getByRole("article");
  expect(within(card).getByText("77 / 110 (70%)")).toBeVisible();
  expect(
    within(card).getByText("Full court 6.4s · Suicide 31.2s"),
  ).toBeVisible();
  expect(within(card).getAllByRole("listitem")).toHaveLength(11);
  const bests = screen.getByLabelText("Personal bests");
  expect(within(bests).getByText("70%")).toBeVisible();
  expect(within(bests).getByText("6.4s")).toBeVisible();
  expect(within(bests).getByText("31.2s")).toBeVisible();
  r.unmount();
  await renderApp(); // tab choice is remembered
  expect(screen.getByRole("article")).toHaveTextContent("77 / 110 (70%)");
  // independent of workout checks and uses no other storage keys
  const checks = JSON.parse(localStorage.getItem(jk(CHECKLIST_KEY))!).checks;
  expect(Object.values(checks).some(Boolean)).toBe(false);
  expect(localStorage.getItem(jk(SCORER_CHECKLIST_KEY))).toBeNull();
  expect(
    Object.keys(localStorage).filter((k) => k.includes("tracker")),
  ).toEqual([jk(TRACKER_KEY)]);
});

it("saves partial sessions as X / Y and lists newest date first", async () => {
  const u = userEvent.setup();
  await openTracker();
  fireEvent.change(screen.getByLabelText("Date"), {
    target: { value: "2026-10-01" },
  });
  await u.type(spot("Free throw line"), "8");
  await u.click(screen.getByRole("button", { name: "Save" }));
  fireEvent.change(screen.getByLabelText("Date"), {
    target: { value: "2026-11-15" },
  });
  await u.type(spot("Free throw line"), "6");
  await u.type(spot("Top of the key"), "4");
  await u.click(screen.getByRole("button", { name: "Save" }));
  const cards = screen.getAllByRole("article");
  expect(cards[0]).toHaveTextContent("Sun, Nov 15, 2026");
  expect(cards[0]).toHaveTextContent("10 / 20 (50%)");
  expect(cards[1]).toHaveTextContent("8 / 10 (80%)");
  expect(within(cards[0]).getAllByText("—")).toHaveLength(9);
});

it("edits an entry in place and deletes with confirmation", async () => {
  const u = userEvent.setup();
  seed([
    {
      id: "a",
      date: "2026-11-01",
      shots: { topKey: 3 },
      sprints: { fullCourt: 7 },
      savedAt: 1,
    },
  ]);
  await openTracker();
  await u.click(screen.getByRole("button", { name: "Edit" }));
  expect(screen.getByRole("heading", { name: "Edit entry" })).toBeVisible();
  expect(spot("Top of the key")).toHaveValue("3");
  expect(secs("Full court sprint")).toHaveValue("7");
  await u.clear(spot("Top of the key"));
  await u.type(spot("Top of the key"), "9");
  await u.click(screen.getByRole("button", { name: "Save changes" }));
  expect(stored().entries).toHaveLength(1);
  expect(stored().entries[0]).toMatchObject({ id: "a", shots: { topKey: 9 } });
  expect(screen.getByRole("article")).toHaveTextContent("9 / 10 (90%)");
  vi.spyOn(window, "confirm").mockReturnValueOnce(false);
  await u.click(screen.getByRole("button", { name: "Delete" }));
  expect(stored().entries).toHaveLength(1);
  await u.click(screen.getByRole("button", { name: "Delete" }));
  expect(stored().entries).toHaveLength(0);
  expect(screen.queryByRole("article")).not.toBeInTheDocument();
});

it("stopwatch measures elapsed time from the clock and fills the sprint field", async () => {
  await openTracker();
  vi.useFakeTimers();
  const timer = screen.getByRole("timer");
  expect(timer).toHaveTextContent("0.0");
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
  act(() => {
    vi.advanceTimersByTime(12437);
  });
  expect(timer).toHaveTextContent("12.4");
  fireEvent.click(screen.getByRole("button", { name: "Stop" }));
  act(() => {
    vi.advanceTimersByTime(5000);
  });
  expect(timer).toHaveTextContent("12.4");
  fireEvent.click(screen.getByRole("button", { name: "Use for Full Court" }));
  expect(secs("Full court sprint")).toHaveValue("12.4");
  fireEvent.click(screen.getByRole("button", { name: "Use for Suicide" }));
  expect(secs("Suicide sprint")).toHaveValue("12.4");
  fireEvent.click(screen.getByRole("button", { name: "Reset" }));
  expect(timer).toHaveTextContent("0.0");
  expect(
    screen.queryByRole("button", { name: /Use for/ }),
  ).not.toBeInTheDocument();
  // manual typing still works
  fireEvent.change(secs("Full court sprint"), { target: { value: "5.9" } });
  expect(secs("Full court sprint")).toHaveValue("5.9");
});

it("calendar marks logged dates, opens a day, and starts logging for a date", async () => {
  const u = userEvent.setup();
  seed([
    {
      id: "a",
      date: "2026-11-10",
      shots: { topKey: 5 },
      sprints: {},
      savedAt: 1,
    },
    {
      id: "b",
      date: "2026-11-10",
      shots: { topKey: 6 },
      sprints: {},
      savedAt: 2,
    },
  ]);
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 10, 20, 12));
  await openTracker();
  const cal = screen.getByLabelText("Calendar");
  expect(within(cal).getByText("November 2026")).toBeVisible();
  expect(
    within(cal).getByLabelText("Tue, Nov 10, 2026, 2 entries"),
  ).toHaveClass("has");
  expect(within(cal).getByLabelText("Mon, Nov 9, 2026")).not.toHaveClass("has");
  expect(within(cal).getByLabelText("Fri, Nov 20, 2026")).toHaveClass("today");
  expect(within(cal).getByLabelText("Sat, Nov 21, 2026")).toBeDisabled();
  expect(within(cal).getByLabelText("Next month")).toBeDisabled();
  fireEvent.click(within(cal).getByLabelText("Tue, Nov 10, 2026, 2 entries"));
  const panel = screen.getByLabelText("Selected day");
  expect(within(panel).getAllByRole("button", { name: "Open" })).toHaveLength(
    2,
  );
  fireEvent.click(within(panel).getAllByRole("button", { name: "Open" })[0]);
  expect(screen.getByRole("heading", { name: "Edit entry" })).toBeVisible();
  expect(screen.getByLabelText("Date")).toHaveValue("2026-11-10");
  fireEvent.click(within(cal).getByLabelText("Mon, Nov 9, 2026"));
  expect(
    within(screen.getByLabelText("Selected day")).getByText(
      "Nothing logged on this day.",
    ),
  ).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Log this day" }));
  expect(screen.getByLabelText("Date")).toHaveValue("2026-11-09");
  expect(screen.getByRole("heading", { name: "Log practice" })).toBeVisible();
  fireEvent.click(within(cal).getByLabelText("Previous month"));
  expect(within(cal).getByText("October 2026")).toBeVisible();
  expect(within(cal).getByLabelText("Next month")).toBeEnabled();
  void u;
});

it("compare defaults to the two most recent sessions with side-by-side diffs", async () => {
  seed([
    {
      id: "old",
      date: "2026-10-01",
      shots: { freeThrow: 6, topKey: 5 },
      sprints: { fullCourt: 7, suicide: 34.2 },
      savedAt: 1,
    },
    {
      id: "mid",
      date: "2026-11-01",
      shots: { freeThrow: 8, topKey: 5 },
      sprints: { fullCourt: 6.8, suicide: 31.8 },
      savedAt: 2,
    },
    {
      id: "new",
      date: "2026-12-01",
      shots: { freeThrow: 7, topKey: 9 },
      sprints: { fullCourt: 6.9, suicide: 31.5 },
      savedAt: 3,
    },
  ]);
  await openTracker();
  const cmp = screen.getByLabelText("Compare");
  const [before, after] = within(cmp).getAllByRole("combobox");
  expect(before).toHaveDisplayValue("Sun, Nov 1, 2026");
  expect(after).toHaveDisplayValue("Tue, Dec 1, 2026");
  expect(within(cmp).getByText("8/10 → 7/10 (−1)")).toBeVisible();
  expect(within(cmp).getByText("5/10 → 9/10 (+4)")).toBeVisible();
  expect(within(cmp).getByText("6.8s → 6.9s (+0.1s slower)")).toBeVisible();
  expect(within(cmp).getByText("31.8s → 31.5s (−0.3s faster)")).toBeVisible();
  expect(within(cmp).getAllByText("— → —")).toHaveLength(9);
  expect(within(cmp).getByTestId("cmp-total")).toHaveTextContent(
    "13/20 (65%) → 16/20 (80%)",
  );
  expect(within(cmp).getByTestId("cmp-total")).toHaveTextContent("+15 pts");
  expect(
    within(cmp).getByText("31.8s → 31.5s (−0.3s faster)").closest("li"),
  ).toHaveClass("up");
  expect(
    within(cmp).getByText("6.8s → 6.9s (+0.1s slower)").closest("li"),
  ).toHaveClass("down");
  fireEvent.change(before, { target: { value: "old" } });
  expect(within(cmp).getByText("34.2s → 31.5s (−2.7s faster)")).toBeVisible();
  fireEvent.change(after, { target: { value: "old" } });
  expect(
    within(cmp).getByText("Pick two different practices to compare."),
  ).toBeVisible();
});

it("compare asks for two saved practices when fewer exist", async () => {
  seed([
    {
      id: "a",
      date: "2026-11-01",
      shots: { topKey: 5 },
      sprints: {},
      savedAt: 1,
    },
  ]);
  await openTracker();
  expect(screen.getByLabelText("Compare")).toHaveTextContent(
    "Save two practices",
  );
  expect(
    within(screen.getByLabelText("Compare")).queryByRole("combobox"),
  ).not.toBeInTheDocument();
});

it("leaves unreadable tracker data untouched until the user starts fresh", async () => {
  localStorage.setItem(jk(TRACKER_KEY), "garbage");
  await openTracker();
  expect(screen.getByRole("alert")).toHaveTextContent(/couldn’t be read/);
  expect(localStorage.getItem(jk(TRACKER_KEY))).toBe("garbage");
  fireEvent.click(
    screen.getByRole("button", { name: "Start a fresh tracker" }),
  );
  expect(spot("Left corner 3")).toBeVisible();
});

it("uses no network or accounts", async () => {
  const f = vi.fn();
  vi.stubGlobal("fetch", f);
  await openTracker();
  expect(f).not.toHaveBeenCalled();
  expect(screen.queryByLabelText(/password|email/i)).not.toBeInTheDocument();
  vi.unstubAllGlobals();
});
