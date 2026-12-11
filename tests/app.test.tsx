import { it, expect, vi } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderApp, jk } from "./helpers";
import {
  CHECKLIST_KEY,
  SCORER_CHECKLIST_KEY,
  freshChecklist,
  parseChecklist,
  currentDay,
  loadWorkout,
  saveWorkout,
  scorerTaskIds,
  taskIds,
} from "../src/checklist";
import { DATA_KEY, UI_KEY, freshStore, dayKey } from "../src/model";
it("opens on the Fundamentals workout: 20 checkboxes, fixed Make 5, and no counters, goals or account forms", async () => {
  await renderApp();
  expect(
    screen.getByRole("heading", { level: 1, name: "Mamba Mentality" }),
  ).toBeVisible();
  expect(screen.getByText("Workout 1: Fundamentals")).toBeVisible();
  expect(screen.getAllByRole("checkbox")).toHaveLength(20);
  expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  expect(screen.queryByRole("spinbutton")).not.toBeInTheDocument();
  expect(screen.queryByRole("timer")).not.toBeInTheDocument();
  expect(screen.getAllByText(/Make 5$/)).toHaveLength(19);
  expect(screen.getByLabelText("Warm-up done")).toBeVisible();
  expect(
    screen.getByRole("tablist", { name: "Choose a workout" }),
  ).toBeVisible();
  expect(screen.getByRole("tab", { name: "Fundamentals" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
});
it("retains checked tasks on reload", async () => {
  const r = await await renderApp();
  fireEvent.click(screen.getByLabelText("2 feet · Make 5"));
  fireEvent.click(screen.getByLabelText("Warm-up done"));
  expect(screen.getByText("2 / 20 checked")).toBeVisible();
  r.unmount();
  await renderApp();
  expect(screen.getByLabelText("2 feet · Make 5")).toBeChecked();
  expect(screen.getByLabelText("Warm-up done")).toBeChecked();
});
it("every layup and pull-up has left/right independent checks", async () => {
  await renderApp();
  const checks = screen.getAllByRole("checkbox");
  checks.slice(8).forEach((el) => fireEvent.click(el));
  const saved = parseChecklist(localStorage.getItem(jk(CHECKLIST_KEY))!);
  expect(taskIds.slice(8).every((id) => saved.checks[id])).toBe(true);
  expect(saved.checks.s0).toBe(false);
  expect(screen.getAllByLabelText("Right side · Make 5")).toHaveLength(6);
  expect(screen.getAllByLabelText("Left side · Make 5")).toHaveLength(6);
});
it("supports keyboard checkbox toggling", async () => {
  const u = userEvent.setup();
  await renderApp();
  const c = screen.getByLabelText("2 feet · Make 5");
  c.focus();
  await u.keyboard(" ");
  expect(c).toBeChecked();
  await u.keyboard(" ");
  expect(c).not.toBeChecked();
});
it("clear-today needs confirmation and never touches golf data or old saved counters", async () => {
  localStorage.setItem("golf-speed-plan", "keep");
  localStorage.setItem(jk(DATA_KEY), "old-data");
  await renderApp();
  fireEvent.click(screen.getByLabelText("Warm-up done"));
  vi.mocked(window.confirm).mockReturnValueOnce(false);
  fireEvent.click(screen.getByRole("button", { name: "Clear today’s checks" }));
  expect(screen.getByLabelText("Warm-up done")).toBeChecked();
  fireEvent.click(screen.getByRole("button", { name: "Clear today’s checks" }));
  expect(screen.getByLabelText("Warm-up done")).not.toBeChecked();
  expect(localStorage.getItem("golf-speed-plan")).toBe("keep");
  expect(localStorage.getItem(jk(DATA_KEY))).toBe("old-data");
});
it("automatically gives a fresh local-date checklist after midnight", async () => {
  vi.setSystemTime(new Date(2026, 10, 8, 23, 59, 58));
  await renderApp();
  fireEvent.click(screen.getByLabelText("Warm-up done"));
  vi.setSystemTime(new Date(2026, 10, 9, 0, 0, 8));
  act(() => {
    window.dispatchEvent(new Event("focus"));
  });
  expect(screen.getByLabelText("Warm-up done")).not.toBeChecked();
  expect(parseChecklist(localStorage.getItem(jk(CHECKLIST_KEY))!).date).toBe(
    "2026-11-09",
  );
});
it("resets past-day checks on reload and focus", async () => {
  const data = freshChecklist("2026-01-01");
  data.checks.s0 = true;
  localStorage.setItem(jk(CHECKLIST_KEY), JSON.stringify(data));
  await renderApp();
  expect(screen.getByLabelText("2 feet · Make 5")).not.toBeChecked();
  expect(parseChecklist(localStorage.getItem(jk(CHECKLIST_KEY))!).date).toBe(
    dayKey(),
  );
});
it("preserves corrupt checklist storage rather than silently overwriting", async () => {
  localStorage.setItem(jk(CHECKLIST_KEY), "bad");
  await renderApp();
  expect(screen.getByRole("alert")).toHaveTextContent("could not read or save");
  expect(localStorage.getItem(jk(CHECKLIST_KEY))).toBe("bad");
});
it("migrates only today's old counters at or over five and all-done warm-up", async () => {
  const old = freshStore();
  old.current.counts.s0 = 5;
  old.current.counts.s1 = 4;
  old.current.counts["layup-0-left"] = 8;
  old.current.warmup.fill(true);
  localStorage.setItem(jk(DATA_KEY), JSON.stringify(old));
  await renderApp();
  expect(screen.getByLabelText("2 feet · Make 5")).toBeChecked();
  expect(screen.getByLabelText("4 feet · Make 5")).not.toBeChecked();
  expect(screen.getByLabelText("Warm-up done")).toBeChecked();
  expect(
    parseChecklist(localStorage.getItem(jk(CHECKLIST_KEY))!).checks[
      "layup-0-left"
    ],
  ).toBe(true);
  expect(
    JSON.parse(localStorage.getItem(jk(DATA_KEY))!).current.counts.s1,
  ).toBe(4);
});
it("keeps demonstrations collapsed and static until explicitly played", async () => {
  await renderApp();
  expect(screen.getByAltText(/Side-view shooting diagram/)).not.toBeVisible();
  const summary = screen.getByText("Show shooting demo & tips");
  fireEvent.click(summary);
  expect(screen.getByAltText(/Side-view shooting diagram/)).toBeVisible();
  expect(screen.getByAltText(/Side-view shooting diagram/)).toHaveAttribute(
    "src",
    expect.stringContaining("form-shot.png"),
  );
  expect(
    screen.queryByRole("button", { name: /Pause demo/ }),
  ).not.toBeInTheDocument();
});
it("rejects malformed checklist schema and drops unknown fields", async () => {
  expect(() => parseChecklist("{}")).toThrow();
  expect(() => parseChecklist("bad")).toThrow();
  const data = freshChecklist();
  expect(currentDay(data, data.date)).toBe(data);
  expect(
    Object.keys(parseChecklist(JSON.stringify({ ...data, extra: "ignore" }))),
  ).not.toContain("extra");
});

it("switches to the 45-minute scorer plan with timed sections and Make 5 checks", async () => {
  await renderApp();
  fireEvent.click(screen.getByRole("tab", { name: "45-Min Scorer" }));
  expect(screen.getByText("Workout 2: 45-Min Scorer")).toBeVisible();
  expect(
    screen.getByRole("heading", { name: "45 minutes. Make 5." }),
  ).toBeVisible();
  expect(screen.getByRole("tab", { name: "45-Min Scorer" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  expect(screen.getAllByRole("checkbox")).toHaveLength(24);
  expect(screen.getAllByText(/Make 5$/)).toHaveLength(23);
  expect(screen.getByLabelText("Stationary handles done")).toBeVisible();
  expect(screen.getByText("5 min · easy")).toBeVisible();
  expect(screen.getAllByText("10 min")).toHaveLength(2);
  expect(screen.getAllByText("8 min")).toHaveLength(2);
  expect(screen.getByRole("heading", { name: "Catch & shoot" })).toBeVisible();
  expect(screen.getByRole("heading", { name: "Catch & drive" })).toBeVisible();
  expect(
    screen.getByRole("heading", { name: "3 attacking handles" }),
  ).toBeVisible();
  expect(
    screen.getByRole("heading", { name: "3 pull-up jumpers" }),
  ).toBeVisible();
  expect(screen.getByRole("heading", { name: "Free throws" })).toBeVisible();
  expect(screen.getByLabelText("Left corner · Make 5")).toBeVisible();
  expect(
    screen.getByLabelText("Shot fake and drive, left · Make 5"),
  ).toBeVisible();
  expect(
    screen.getByRole("heading", { name: "Between the legs" }),
  ).toBeVisible();
  expect(
    screen.getByRole("heading", { name: "Hesitation pull-up" }),
  ).toBeVisible();
  expect(screen.getByLabelText("Free throws · Make 5")).toBeVisible();
  expect(screen.queryByRole("timer")).not.toBeInTheDocument();
});
it("keeps Fundamentals and 45-Min Scorer checks independent and remembers the selected workout", async () => {
  const r = await await renderApp();
  fireEvent.click(screen.getByLabelText("2 feet · Make 5"));
  fireEvent.click(screen.getByRole("tab", { name: "45-Min Scorer" }));
  fireEvent.click(screen.getByLabelText("Left corner · Make 5"));
  expect(screen.getByText("1 / 24 checked")).toBeVisible();
  r.unmount();
  await renderApp();
  expect(screen.getByRole("tab", { name: "45-Min Scorer" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  expect(screen.getByLabelText("Left corner · Make 5")).toBeChecked();
  fireEvent.click(screen.getByRole("tab", { name: "Fundamentals" }));
  expect(screen.getByLabelText("2 feet · Make 5")).toBeChecked();
  expect(screen.getByLabelText("Warm-up done")).not.toBeChecked();
  expect(
    parseChecklist(localStorage.getItem(jk(CHECKLIST_KEY))!).checks.s0,
  ).toBe(true);
  expect(
    parseChecklist(
      localStorage.getItem(jk(SCORER_CHECKLIST_KEY))!,
      scorerTaskIds,
    ).checks["scorer-spot-left-corner"],
  ).toBe(true);
});
it("clears only the active workout and leaves the other checklist and golf data alone", async () => {
  localStorage.setItem("golf-speed-plan", "keep");
  await renderApp();
  fireEvent.click(screen.getByLabelText("Warm-up done"));
  fireEvent.click(screen.getByRole("tab", { name: "45-Min Scorer" }));
  fireEvent.click(screen.getByLabelText("Free throws · Make 5"));
  fireEvent.click(screen.getByRole("button", { name: "Clear today’s checks" }));
  expect(screen.getByLabelText("Free throws · Make 5")).not.toBeChecked();
  fireEvent.click(screen.getByRole("tab", { name: "Fundamentals" }));
  expect(screen.getByLabelText("Warm-up done")).toBeChecked();
  expect(localStorage.getItem("golf-speed-plan")).toBe("keep");
});
it("gives the scorer plan a fresh local-date checklist after midnight", async () => {
  vi.setSystemTime(new Date(2026, 10, 8, 23, 59, 58));
  await renderApp();
  fireEvent.click(screen.getByRole("tab", { name: "45-Min Scorer" }));
  fireEvent.click(screen.getByLabelText("Close form shots · Make 5"));
  vi.setSystemTime(new Date(2026, 10, 9, 0, 0, 8));
  act(() => {
    window.dispatchEvent(new Event("focus"));
  });
  expect(screen.getByLabelText("Close form shots · Make 5")).not.toBeChecked();
  expect(
    parseChecklist(
      localStorage.getItem(jk(SCORER_CHECKLIST_KEY))!,
      scorerTaskIds,
    ).date,
  ).toBe("2026-11-09");
});
it("reuses crossover and in-and-out demos on the scorer plan, without inventing links", async () => {
  await renderApp();
  fireEvent.click(screen.getByRole("tab", { name: "45-Min Scorer" }));
  expect(screen.getByText("Show crossover attack demos & tips")).toBeVisible();
  expect(screen.getByText("Show in-and-out attack demos & tips")).toBeVisible();
  expect(screen.getByText("Show crossover pull-up demos & tips")).toBeVisible();
  expect(screen.queryByText(/Between the legs demos/)).not.toBeInTheDocument();
  expect(
    screen.queryByText(/Hesitation pull-up demos/),
  ).not.toBeInTheDocument();
  const hrefs = [
    ...new Set(
      screen.getAllByRole("link").map((link) => link.getAttribute("href")),
    ),
  ].sort();
  expect(hrefs).toEqual(
    [
      "https://www.ballerbootcamp.com/",
      "https://www.instagram.com/reel/DfXl-WPxtbo/",
      "https://www.instagram.com/reel/DffZtFzRdxu/",
    ].sort(),
  );
  expect(
    screen.queryByRole("link", { name: "Watch double-crossover example ↗" }),
  ).not.toBeInTheDocument();
});
it("stores the selected workout and falls back to Fundamentals if the preference is unreadable", async () => {
  saveWorkout("scorer");
  expect(loadWorkout()).toBe("scorer");
  localStorage.setItem(UI_KEY, "bad");
  expect(loadWorkout()).toBe("fundamentals");
});
