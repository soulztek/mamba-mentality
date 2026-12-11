import { expect } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import { screen } from "@testing-library/react";
import App from "../src/App";
import { PLAYERS_KEY, MIGRATED_PLAYER, scopedKey } from "../src/players";
import { hashPin } from "../src/pin";
import { waitFor } from "@testing-library/react";

export const TEST_PIN = "2468";
/** A stored PIN record for TEST_PIN (salt "0011223344556677"). */
export async function testPinRecord() {
  const salt = "0011223344556677";
  return {
    salt,
    hash: await hashPin(TEST_PIN, salt),
    fails: 0,
    lockedUntil: 0,
  };
}
/** Types a PIN into the visible PIN box and presses the submit button. */
export async function enterPin(pin: string, button: string | RegExp) {
  fireEvent.change(screen.getByLabelText("4-digit PIN"), {
    target: { value: pin },
  });
  fireEvent.click(screen.getByRole("button", { name: button }));
}
/** Creates a PIN on the "choose a PIN" screen. */
export async function createPin(pin: string, button: string | RegExp) {
  fireEvent.change(screen.getByLabelText("Choose a 4-digit PIN"), {
    target: { value: pin },
  });
  fireEvent.change(screen.getByLabelText("Type the PIN again"), {
    target: { value: pin },
  });
  fireEvent.click(screen.getByRole("button", { name: button }));
}

/** Seeds a "Jayce" profile (unless the test set up players), renders, and starts training as him. */
export async function renderApp(playerName: string = MIGRATED_PLAYER.name) {
  if (localStorage.getItem(PLAYERS_KEY) === null)
    localStorage.setItem(
      PLAYERS_KEY,
      JSON.stringify({
        version: 1,
        players: [
          {
            id: MIGRATED_PLAYER.id,
            name: MIGRATED_PLAYER.name,
            pin: await testPinRecord(),
          },
        ],
        lastId: MIGRATED_PLAYER.id,
      }),
    );
  const result = render(<App />);
  // Synchronous click: the picker button's accessible name is the player's name.
  fireEvent.click(
    screen.getByRole("button", { name: new RegExp(`^${playerName}`) }),
  );
  const enter = screen.queryByLabelText("4-digit PIN");
  if (enter) {
    await enterPin(TEST_PIN, "Start");
  } else if (screen.queryByLabelText("Choose a 4-digit PIN")) {
    await createPin(TEST_PIN, "Save and start");
  }
  await waitFor(() => expect(screen.getByRole("tablist")).toBeVisible());
  return result;
}
/** Storage key for the default test player. */
export const jk = (base: string) => scopedKey(base, MIGRATED_PLAYER.id);
