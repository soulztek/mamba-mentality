import { it, expect } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import App from "../src/App";
import { ACTIVITY_KEY, GOALS_KEY, addDays, saveActivity, saveTargets, weekStart } from "../src/activity";
import { dayKey } from "../src/model";
import { PLAYERS_KEY } from "../src/players";
import { makePinRecord } from "../src/pin";
import { TRACKER_KEY } from "../src/tracker";
import { enterPin, jk, renderApp, TEST_PIN, testPinRecord } from "./helpers";

const read = (k: string) => JSON.parse(localStorage.getItem(k) ?? "null");
const activity = () => read(jk(ACTIVITY_KEY))?.days ?? {};
const today = dayKey();
const monday = weekStart(today);

it("checking a box logs today for that tab; unchecking the last box removes it", async () => {
  await renderApp();
  fireEvent.click(screen.getByLabelText("Warm-up done"));
  await waitFor(() => expect(activity()[today]).toEqual(["fundamentals"]));
  fireEvent.click(screen.getByRole("tab", { name: "Dribbling" }));
  fireEvent.click(screen.getAllByRole("checkbox")[0]);
  fireEvent.click(screen.getAllByRole("checkbox")[1]);
  await waitFor(() => expect(activity()[today]).toEqual(["fundamentals", "dribbling"]));
  // One box still checked: Dribbling stays. Both unchecked: it goes.
  fireEvent.click(screen.getAllByRole("checkbox")[0]);
  expect(activity()[today]).toEqual(["fundamentals", "dribbling"]);
  fireEvent.click(screen.getAllByRole("checkbox")[1]);
  await waitFor(() => expect(activity()[today]).toEqual(["fundamentals"]));
  fireEvent.click(screen.getByRole("tab", { name: "Fundamentals" }));
  fireEvent.click(screen.getByLabelText("Warm-up done"));
  await waitFor(() => expect(activity()[today]).toBeUndefined());
});

it("Scorer and Stretching count too, Clear today's checks removes the day, Assessments are not a goal tab", async () => {
  await renderApp();
  fireEvent.click(screen.getByRole("tab", { name: "45-Min Scorer" }));
  fireEvent.click(screen.getAllByRole("checkbox")[0]);
  fireEvent.click(screen.getByRole("tab", { name: "Stretching" }));
  fireEvent.click(screen.getAllByRole("checkbox")[0]);
  await waitFor(() => expect(activity()[today]).toEqual(["scorer", "stretching"]));
  fireEvent.click(screen.getByRole("button", { name: "Clear today’s checks" }));
  await waitFor(() => expect(activity()[today]).toEqual(["scorer"]));
  fireEvent.click(screen.getByRole("tab", { name: "Assessments" }));
  expect(activity()[today]).toEqual(["scorer"]);
});

it("just opening a tab never erases a day that was imported or backfilled", async () => {
  localStorage.setItem(
    jk(ACTIVITY_KEY),
    JSON.stringify({ version: 1, backfilled: true, days: { [today]: ["dribbling"] } }),
  );
  await renderApp();
  fireEvent.click(screen.getByRole("tab", { name: "Dribbling" }));
  expect(activity()[today]).toEqual(["dribbling"]);
});

it("the Log tab shows the week goal, a Monday-first month calendar and day details", async () => {
  const yesterday = addDays(today, -1);
  saveActivity("jayce", { [yesterday]: ["scorer", "dribbling"], [today]: ["fundamentals"] });
  localStorage.setItem(
    jk(TRACKER_KEY),
    JSON.stringify({ version: 1, entries: [{ id: "a", date: yesterday, shots: { freeThrow: 7 }, sprints: {}, savedAt: 1 }] }),
  );
  await renderApp();
  fireEvent.click(screen.getByRole("tab", { name: "Log" }));
  expect(screen.getByRole("tab", { name: "Log" })).toHaveAttribute("aria-selected", "true");
  const grid = screen.getByRole("grid");
  expect(within(grid).getAllByText(/^[MTWFS]$/).map((e) => e.textContent).join("")).toBe("MTWTFSS");
  // The day cell lists what was done.
  const cell = within(grid).getByRole("gridcell", {
    name: new RegExp(`${parseDayLabel(yesterday)}.*45-Min Scorer, Dribbling, assessment`),
  });
  fireEvent.click(cell);
  const detail = screen.getByRole("region", { name: "Day details" });
  expect(detail).toHaveTextContent("45-Min Scorer");
  expect(detail).toHaveTextContent("Dribbling");
  expect(detail).toHaveTextContent("Assessment");
  expect(detail).not.toHaveTextContent("Fundamentals");
  // Previous / next month.
  const label = screen.getByRole("heading", { level: 2, name: /\d{4}$/ }).textContent;
  fireEvent.click(screen.getByRole("button", { name: "Previous month" }));
  expect(screen.getByRole("heading", { level: 2, name: /\d{4}$/ }).textContent).not.toBe(label);
  fireEvent.click(screen.getByRole("button", { name: "Next month" }));
  expect(screen.getByRole("heading", { level: 2, name: /\d{4}$/ }).textContent).toBe(label);
  expect(screen.getByRole("button", { name: "Next month" })).toBeDisabled();
});
function parseDayLabel(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" });
}

it("shows per-tab and overall weekly progress, then celebrates 'Week goal hit'", async () => {
  saveActivity("jayce", { [monday]: ["fundamentals", "scorer"] });
  await renderApp();
  fireEvent.click(screen.getByRole("tab", { name: "Log" }));
  const card = screen.getByRole("region", { name: "This week" });
  expect(within(card).getAllByLabelText("1 of 1")).toHaveLength(2); // Fundamentals + Scorer
  expect(within(card).getAllByLabelText("0 of 1")).toHaveLength(2);
  expect(card).toHaveTextContent("Nice work. 2 of 4 done so far.");
  expect(card).not.toHaveTextContent("Week goal hit");
  expect(within(card).getByRole("img", { name: "2 of 4 done this week" })).toBeVisible();
  // Finish the other two tabs by checking a box in each.
  fireEvent.click(screen.getByRole("tab", { name: "Dribbling" }));
  fireEvent.click(screen.getAllByRole("checkbox")[0]);
  fireEvent.click(screen.getByRole("tab", { name: "Stretching" }));
  fireEvent.click(screen.getAllByRole("checkbox")[0]);
  fireEvent.click(screen.getByRole("tab", { name: "Log" }));
  const done = screen.getByRole("region", { name: "This week" });
  expect(done).toHaveTextContent("Week goal hit");
  expect(screen.getByRole("img", { name: "4 of 4 done this week" })).toBeVisible();
});

it("is positive only: no missed-day wording and no red X marks", async () => {
  saveActivity("jayce", { [addDays(today, -3)]: ["scorer"] });
  const { container } = await renderApp();
  fireEvent.click(screen.getByRole("tab", { name: "Log" }));
  const text = container.textContent ?? "";
  expect(text).not.toMatch(/missed|failed|behind|streak broken|✗|✘|❌/i);
  // An empty past day is just a gentle rest day.
  const empty = addDays(today, -2);
  fireEvent.click(screen.getByRole("gridcell", { name: new RegExp(parseDayLabel(empty)) }));
  expect(screen.getByRole("region", { name: "Day details" })).toHaveTextContent("Rest day. Nothing logged.");
});

it("shows a 'weeks in a row' streak once two or more goal weeks are in a row", async () => {
  const days: Record<string, string[]> = {};
  for (const w of [-14, -7, 0]) {
    const mon = addDays(monday, w);
    ["fundamentals", "scorer", "dribbling", "stretching"].forEach((t, i) => (days[addDays(mon, i)] = [t]));
  }
  saveActivity("jayce", days as never);
  await renderApp();
  fireEvent.click(screen.getByRole("tab", { name: "Log" }));
  expect(screen.getByText("3 weeks in a row")).toBeVisible();
});

async function openManageUnlocked(extra: Record<string, unknown> = {}) {
  localStorage.setItem(
    PLAYERS_KEY,
    JSON.stringify({
      version: 1,
      players: [{ id: "jayce", name: "Jayce", pin: await testPinRecord() }],
      lastId: "jayce",
      ...extra,
    }),
  );
  render(<App />);
  fireEvent.click(screen.getByText("Manage players & logs"));
}

it("the opening page shows this week's goal for the last player", async () => {
  saveActivity("jayce", { [monday]: ["fundamentals"] });
  await openManageUnlocked();
  const card = screen.getByRole("region", { name: "Jayce’s week" });
  expect(card).toHaveTextContent("Nice work. 1 of 4 done so far.");
  expect(card).toHaveTextContent("Fundamentals");
  expect(card).toHaveTextContent("1/1");
});

it("anyone can set weekly targets 0-7 per tab when there is no Parent PIN", async () => {
  await openManageUnlocked();
  fireEvent.click(screen.getByRole("button", { name: "Weekly goal for Jayce" }));
  const more = (t: string) => screen.getByRole("button", { name: `More days for ${t}` });
  const fewer = (t: string) => screen.getByRole("button", { name: `Fewer days for ${t}` });
  fireEvent.click(fewer("Stretching")); // 1 -> 0
  expect(fewer("Stretching")).toBeDisabled();
  for (let i = 0; i < 9; i++) if (!more("Dribbling").hasAttribute("disabled")) fireEvent.click(more("Dribbling"));
  expect(screen.getByLabelText("Dribbling days per week")).toHaveTextContent("7");
  expect(more("Dribbling")).toBeDisabled();
  fireEvent.click(more("Fundamentals")); // 1 -> 2
  fireEvent.click(screen.getByRole("button", { name: "Save goal" }));
  expect(read(jk(GOALS_KEY))).toEqual({
    version: 1,
    targets: { fundamentals: 2, scorer: 1, dribbling: 7, stretching: 0 },
  });
  expect(screen.getByText("Weekly goal saved for Jayce.")).toBeVisible();
  // The opening card follows the new targets: stretching is left out.
  const card = screen.getByRole("region", { name: "Jayce’s week" });
  expect(card).not.toHaveTextContent("Stretching");
  expect(card).toHaveTextContent("0/7");
});

it("with a Parent PIN set, changing a weekly goal needs that Parent PIN", async () => {
  await openManageUnlocked({ parentPin: await makePinRecord("8642") });
  fireEvent.click(screen.getByRole("button", { name: "Weekly goal for Jayce" }));
  expect(screen.getByRole("heading", { name: "Weekly goal for Jayce" })).toBeVisible();
  await enterPin("0000", "Continue");
  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("isn’t right"));
  expect(localStorage.getItem(jk(GOALS_KEY))).toBeNull();
  // The player's own PIN is not the Parent PIN.
  await enterPin(TEST_PIN, "Continue");
  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("isn’t right"));
  await enterPin("8642", "Continue");
  const fewer = await screen.findByRole("button", { name: "Fewer days for 45-Min Scorer" });
  fireEvent.click(fewer);
  fireEvent.click(screen.getByRole("button", { name: "Save goal" }));
  expect(read(jk(GOALS_KEY)).targets.scorer).toBe(0);
});

it("goal changes stay with each player and are removed with the player", async () => {
  saveTargets("jayce", { fundamentals: 4, scorer: 4, dribbling: 4, stretching: 4 });
  saveActivity("jayce", { [today]: ["scorer"] });
  await openManageUnlocked();
  fireEvent.click(screen.getByRole("button", { name: "Delete Jayce" }));
  await enterPin(TEST_PIN, "Continue");
  await waitFor(() => expect(localStorage.getItem(jk(ACTIVITY_KEY))).toBeNull());
  expect(localStorage.getItem(jk(GOALS_KEY))).toBeNull();
});
