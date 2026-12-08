import { it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import App from "../src/App";
import { DRIBBLING_CHECKLIST_KEY, saveWorkout } from "../src/checklist";
import {
  dribblingDrills,
  dribblingTaskIds,
  videoLink,
  DRIBBLING_VIDEO_URL,
} from "../src/dribbling";
import { workoutIds, workoutMeta, isWorkoutId } from "../src/workouts";

beforeEach(() => localStorage.clear());

it("lists the video's drills in order with its real chapter times", () => {
  expect(dribblingDrills.map((d) => d.title)).toEqual([
    "Pound dribble",
    "Figure eight",
    "V dribble",
    "In-and-out dribble",
    "Between the legs",
    "Behind the back",
    "Bonus: walking between the legs",
  ]);
  expect(dribblingDrills.map((d) => d.start)).toEqual([
    51, 123, 159, 193, 231, 292, 334,
  ]);
  expect(dribblingDrills[0].tag).toBe("20 · 20 · 20");
  expect(dribblingTaskIds).toHaveLength(15);
  expect(new Set(dribblingTaskIds).size).toBe(15);
  expect(videoLink(51)).toBe(
    "https://www.youtube.com/watch?v=CLoWxOvlHkk&t=51s",
  );
});

it("adds a Dribbling pill before Assessments and keeps the other tabs", () => {
  expect(workoutIds).toEqual([
    "fundamentals",
    "scorer",
    "dribbling",
    "tracker",
  ]);
  expect(workoutMeta.dribbling.label).toBe("Dribbling");
  expect(isWorkoutId("dribbling")).toBe(true);
  expect(isWorkoutId("nope")).toBe(false);
  render(<App />);
  expect(screen.getAllByRole("tab").map((t) => t.textContent)).toEqual([
    "Fundamentals",
    "45-Min Scorer",
    "Dribbling",
    "Assessments",
  ]);
});

it("shows the dribbling workout with video links and saves checks per workout", () => {
  render(<App />);
  fireEvent.click(screen.getByRole("tab", { name: "Dribbling" }));
  expect(screen.getByText("Workout 3: Dribbling")).toBeVisible();
  expect(screen.getAllByRole("checkbox")).toHaveLength(15);
  const full = screen.getByRole("link", { name: /Watch the full workout/ });
  expect(full).toHaveAttribute("href", DRIBBLING_VIDEO_URL);
  expect(full).toHaveAttribute("rel", "noopener noreferrer");
  const drillLinks = screen.getAllByRole("link", { name: /Watch this drill/ });
  expect(drillLinks.map((a) => a.getAttribute("href"))).toEqual(
    [51, 123, 159, 193, 231, 292, 334].map(
      (s) => `${DRIBBLING_VIDEO_URL}&t=${s}s`,
    ),
  );

  const box = screen.getAllByRole("checkbox")[0];
  fireEvent.click(box);
  expect(screen.getByText("1 / 15 checked")).toBeVisible();
  expect(
    JSON.parse(localStorage.getItem(DRIBBLING_CHECKLIST_KEY)!).checks[
      dribblingTaskIds[0]
    ],
  ).toBe(true);
  // Other workouts are not affected.
  fireEvent.click(screen.getByRole("tab", { name: "45-Min Scorer" }));
  expect(screen.getByText("0 / 24 checked")).toBeVisible();
  fireEvent.click(screen.getByRole("tab", { name: "Dribbling" }));
  expect(screen.getByText("1 / 15 checked")).toBeVisible();
});

it("restores the Dribbling tab on reopen and has no forms or accounts", () => {
  saveWorkout("dribbling");
  render(<App />);
  expect(screen.getByRole("tab", { name: "Dribbling" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  const panel = screen.getByRole("tabpanel");
  expect(within(panel).queryByRole("textbox")).not.toBeInTheDocument();
  expect(within(panel).queryByRole("spinbutton")).not.toBeInTheDocument();
});
