import { render, fireEvent } from "@testing-library/react";
import { screen } from "@testing-library/react";
import App from "../src/App";
import { PLAYERS_KEY, MIGRATED_PLAYER, scopedKey } from "../src/players";

/** Seeds a "Jayce" profile (unless the test set up players), renders, and starts training as him. */
export function renderApp(playerName: string = MIGRATED_PLAYER.name) {
  if (localStorage.getItem(PLAYERS_KEY) === null)
    localStorage.setItem(
      PLAYERS_KEY,
      JSON.stringify({
        version: 1,
        players: [{ id: MIGRATED_PLAYER.id, name: MIGRATED_PLAYER.name }],
        lastId: MIGRATED_PLAYER.id,
      }),
    );
  const result = render(<App />);
  // Synchronous click: the picker button's accessible name is the player's name.
  fireEvent.click(
    screen.getByRole("button", { name: new RegExp(`^${playerName}`) }),
  );
  return result;
}
/** Storage key for the default test player. */
export const jk = (base: string) => scopedKey(base, MIGRATED_PLAYER.id);
