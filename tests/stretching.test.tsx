import { it, expect } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { renderApp, jk, TEST_PIN, enterPin, createPin } from "./helpers";
import { waitFor } from "@testing-library/react";
import { scopedKey } from "../src/players";
import { PLAYERS_KEY } from "../src/players";
import {
  STRETCHING_CHECKLIST_KEY,
  stretchingGroups,
  stretchingTaskIds,
} from "../src/stretching";

const expected: [string, string, string][] = [
  ["Knee-to-wall ankle rocks", "10 per side", "ElrpduJn92Y"],
  ["Leg swings", "10 front to back + 10 side to side per leg", "korxBhGzzJE"],
  ["Walking lunge with a twist", "Length of the court", "1Y2o9Tw0uDg"],
  ["High knees, butt kicks & side shuffles", "Down and back", "2AvGxThvq_8"],
  [
    "Jumps and landings",
    "5 two-foot jumps + 3 single-leg hops per leg",
    "UM8rfKNB0iA",
  ],
  ["Band walks", "10 steps sideways each way", "mKCe63bpPxA"],
  ["Monster walks", "10 steps forward and diagonally each way", "RZ5gkPO2oyw"],
  ["Banded glute bridge", "2 sets of 10", "Zr2RLjIjCN0"],
  [
    "Single-leg balance with a partner’s gentle pushes",
    "20 seconds per leg",
    "qbIVRU85R00",
  ],
  ["Band pull-aparts", "2 sets of 12", "eZwnwWMkEL4"],
  ["Ankle band eversion & inversion", "12 each way per foot", "Lit0LYr7RLY"],
  ["Seated hamstring stretch", "20–30 seconds per side", "HFPbNaMzW3M"],
  ["Half-kneeling hip flexor stretch", "20–30 seconds per side", "mzPvzMivukw"],
  ["Standing quad stretch", "20–30 seconds per side", "j-KreYRNOCc"],
  ["Calf stretch against the wall", "20–30 seconds per side", "2_2GMXTc1BE"],
  ["Butterfly adductor stretch", "20–30 seconds per side", "4J7kbCmPScQ"],
];

it("lists the routine's 16 moves in order with the given amounts and demo links", async () => {
  const moves = stretchingGroups.flatMap((g) => g.moves);
  expect(moves.map((m) => [m.name, m.amount, m.videoId])).toEqual(expected);
  expect(stretchingTaskIds).toHaveLength(16);
  expect(new Set(stretchingTaskIds).size).toBe(16);
  expect(stretchingGroups.map((g) => g.title)).toEqual([
    "Before play, without the band",
    "Before play, with the band",
    "After practice",
  ]);
  expect(stretchingGroups.map((g) => g.moves.length)).toEqual([5, 6, 5]);
});

it("adds the Stretching tab between Dribbling and Assessments", async () => {
  await renderApp();
  const tabs = screen.getAllByRole("tab").map((t) => t.textContent);
  expect(tabs).toEqual([
    "Fundamentals",
    "45-Min Scorer",
    "Dribbling",
    "Stretching",
    "Assessments",
    "Log",
  ]);
  fireEvent.click(screen.getByRole("tab", { name: "Stretching" }));
  expect(screen.getByRole("tab", { name: "Stretching" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  expect(screen.getByText("Stretching: Injury Prevention")).toBeVisible();
  expect(screen.getAllByRole("checkbox")).toHaveLength(16);
  expect(screen.getByText("0 / 16 checked")).toBeVisible();
  const demos = screen.getAllByRole("link", { name: /^Watch demo/ });
  expect(demos.map((a) => a.getAttribute("href"))).toEqual(
    expected.map(([, , id]) => `https://www.youtube.com/watch?v=${id}`),
  );
  for (const a of demos) {
    expect(a).toHaveAttribute("target", "_blank");
    expect(a).toHaveAttribute("rel", "noopener noreferrer");
  }
  expect(
    screen.getByRole("link", {
      name: /Single-leg balance.*\(Partner-push demo\)/,
    }),
  ).toBeVisible();
  expect(document.querySelector("iframe")).toBeNull();
  const bridge = screen.getByText("Banded glute bridge").closest("article")!;
  expect(
    within(bridge).getByText(/Band just above the knees\. Ribs down/),
  ).toBeVisible();
});

it("saves Stretching checks per player, separately from other tabs", async () => {
  const r = await await renderApp();
  fireEvent.click(screen.getByRole("tab", { name: "Stretching" }));
  fireEvent.click(screen.getByLabelText("Band walks"));
  fireEvent.click(screen.getByLabelText("Standing quad stretch"));
  expect(screen.getByText("2 / 16 checked")).toBeVisible();
  expect(
    JSON.parse(localStorage.getItem(jk(STRETCHING_CHECKLIST_KEY))!).checks[
      "stretch-band-walks"
    ],
  ).toBe(true);
  // Other workouts are untouched.
  fireEvent.click(screen.getByRole("tab", { name: "Fundamentals" }));
  expect(screen.getByText("0 / 20 checked")).toBeVisible();
  // Reload keeps the checks.
  r.unmount();
  await renderApp();
  fireEvent.click(screen.getByRole("tab", { name: "Stretching" }));
  expect(screen.getByLabelText("Band walks")).toBeChecked();
});

it("a second player's Stretching checklist starts empty", async () => {
  localStorage.setItem(
    PLAYERS_KEY,
    JSON.stringify({
      version: 1,
      players: [
        { id: "jayce", name: "Jayce" },
        { id: "peli", name: "Eli" },
      ],
      lastId: "jayce",
    }),
  );
  await renderApp();
  fireEvent.click(screen.getByRole("tab", { name: "Stretching" }));
  fireEvent.click(screen.getByLabelText("Band walks"));
  fireEvent.click(screen.getByRole("button", { name: /Switch player/ }));
  fireEvent.click(screen.getByRole("button", { name: /^Eli/ }));
  await createPin(TEST_PIN, "Save and start");
  await waitFor(() => expect(screen.getByRole("tablist")).toBeVisible());
  fireEvent.click(screen.getByRole("tab", { name: "Stretching" }));
  expect(screen.getByLabelText("Band walks")).not.toBeChecked();
  fireEvent.click(screen.getByLabelText("Leg swings"));
  expect(
    localStorage.getItem(scopedKey(STRETCHING_CHECKLIST_KEY, "peli")),
  ).not.toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /Switch player/ }));
  fireEvent.click(screen.getByRole("button", { name: /^Jayce/ }));
  await enterPin(TEST_PIN, "Start");
  await waitFor(() => expect(screen.getByRole("tablist")).toBeVisible());
  fireEvent.click(screen.getByRole("tab", { name: "Stretching" }));
  expect(screen.getByLabelText("Band walks")).toBeChecked();
  expect(screen.getByLabelText("Leg swings")).not.toBeChecked();
});

it("clears only today's Stretching checks after a confirm", async () => {
  await renderApp();
  fireEvent.click(screen.getByRole("tab", { name: "Stretching" }));
  fireEvent.click(screen.getByLabelText("Band walks"));
  (window.confirm as any).mockReturnValueOnce(false);
  fireEvent.click(screen.getByRole("button", { name: "Clear today’s checks" }));
  expect(screen.getByLabelText("Band walks")).toBeChecked();
  fireEvent.click(screen.getByRole("button", { name: "Clear today’s checks" }));
  expect(screen.getByLabelText("Band walks")).not.toBeChecked();
});

it("includes Stretching checks in export and import for a player", async () => {
  const { buildExport, parseExport, applyImport, loadPlayers } =
    await import("../src/players");
  localStorage.setItem(
    PLAYERS_KEY,
    JSON.stringify({
      version: 1,
      players: [{ id: "jayce", name: "Jayce" }],
      lastId: "jayce",
    }),
  );
  const today = new Date();
  const date = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  localStorage.setItem(
    scopedKey(STRETCHING_CHECKLIST_KEY, "jayce"),
    JSON.stringify({
      version: 1,
      date,
      checks: Object.fromEntries(
        stretchingTaskIds.map((id) => [id, id === "stretch-band-walks"]),
      ),
    }),
  );
  const store = loadPlayers();
  const file = parseExport(JSON.stringify(buildExport(store, ["jayce"])));
  expect(
    file.players[0].checklists.stretching?.checks["stretch-band-walks"],
  ).toBe(true);
  localStorage.clear();
  const res = applyImport({ version: 1, players: [], lastId: null }, file);
  const id = res.store.players[0].id;
  expect(
    JSON.parse(localStorage.getItem(scopedKey(STRETCHING_CHECKLIST_KEY, id))!)
      .checks["stretch-band-walks"],
  ).toBe(true);
});
