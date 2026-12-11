import { it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { renderApp, jk } from "./helpers";
import { DRIBBLING_CHECKLIST_KEY, saveWorkout } from "../src/checklist";
import {
  dribblingDrills,
  dribblingTaskIds,
  dribblingKeys,
  videoLink,
  DRIBBLING_VIDEO_URL,
} from "../src/dribbling";
import { workoutIds, workoutMeta } from "../src/workouts";

beforeEach(() => localStorage.clear());

it("follows the 5–10 minute beginner video's drills and chapter times", async () => {
  expect(DRIBBLING_VIDEO_URL).toBe(
    "https://www.youtube.com/watch?v=AuJ3nSp_s80",
  );
  expect(dribblingDrills.map((d) => d.title)).toEqual([
    "V dribble",
    "Pound series",
    "Figure 8",
    "In-and-out",
    "Between the legs progression",
    "Bonus: walking between the legs",
    "Bonus: walking behind the back",
  ]);
  expect(dribblingDrills.map((d) => d.start)).toEqual([
    99, 153, 213, 243, 277, 346, 384,
  ]);
  expect(dribblingKeys.start).toBe(31);
  expect(dribblingDrills[0].tag).toBe("50 each hand");
  // Only the V dribble has a stated rep count.
  expect(dribblingDrills.filter((d) => d.tag && /\d/.test(d.tag))).toHaveLength(
    1,
  );
  expect(dribblingTaskIds).toHaveLength(18);
  expect(new Set(dribblingTaskIds).size).toBe(18);
  expect(videoLink(99)).toBe(
    "https://www.youtube.com/watch?v=AuJ3nSp_s80&t=99s",
  );
});

it("keeps the six pills in order", async () => {
  expect(workoutIds).toEqual([
    "fundamentals",
    "scorer",
    "dribbling",
    "stretching",
    "tracker",
    "log",
  ]);
  expect(workoutMeta.dribbling.label).toBe("Dribbling");
});

it("shows the new dribbling workout with timestamp links and saves checks separately", async () => {
  await renderApp();
  fireEvent.click(screen.getByRole("tab", { name: "Dribbling" }));
  expect(screen.getByText("Workout 3: Dribbling")).toBeVisible();
  expect(screen.getAllByRole("checkbox")).toHaveLength(18);
  expect(
    screen.getByRole("link", { name: /Watch the full workout/ }),
  ).toHaveAttribute("href", DRIBBLING_VIDEO_URL);
  expect(
    screen
      .getAllByRole("link", { name: /Watch this drill/ })
      .map((a) => a.getAttribute("href")),
  ).toEqual(
    [99, 153, 213, 243, 277, 346, 384].map(
      (s) => `${DRIBBLING_VIDEO_URL}&t=${s}s`,
    ),
  );
  expect(screen.getByRole("link", { name: /Watch the keys/ })).toHaveAttribute(
    "href",
    `${DRIBBLING_VIDEO_URL}&t=31s`,
  );
  // The old video is gone from the tab.
  const html = document.body.innerHTML;
  expect(html).not.toContain("CLoWxOvlHkk");
  expect(html).not.toContain("ILoveBasketballTV");
  fireEvent.click(screen.getAllByRole("checkbox")[0]);
  expect(screen.getByText("1 / 18 checked")).toBeVisible();
  expect(
    JSON.parse(localStorage.getItem(jk(DRIBBLING_CHECKLIST_KEY))!).checks[
      dribblingTaskIds[0]
    ],
  ).toBe(true);
  fireEvent.click(screen.getByRole("tab", { name: "45-Min Scorer" }));
  expect(screen.getByText("0 / 24 checked")).toBeVisible();
  fireEvent.click(screen.getByRole("tab", { name: "Dribbling" }));
  expect(screen.getByText("1 / 18 checked")).toBeVisible();
});

it("starts fresh when old dribbling checks from the previous video are stored", async () => {
  localStorage.setItem(
    "jayce-champion-dribbling-checklist-v1",
    JSON.stringify({
      version: 1,
      date: "2000-01-01",
      checks: { "dribbling-pound-right": true },
    }),
  );
  saveWorkout("dribbling");
  await renderApp();
  expect(screen.getByText("0 / 18 checked")).toBeVisible();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  const panel = screen.getByRole("tabpanel");
  expect(within(panel).queryByRole("textbox")).not.toBeInTheDocument();
});
